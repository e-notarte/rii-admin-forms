begin;

create or replace function public.mae_search_supabase_data(
  target_tables text[],
  search_terms text[]
)
returns table (
  table_name text,
  match_count bigint,
  records jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  allowed_table text;
  normalized_terms text[];
  query text;
  found_count bigint;
  found_records jsonb;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and lower(coalesce(role, '')) = 'admin'
      and lower(coalesce(approval_status, '')) = 'approved'
  ) then
    raise exception 'Approved administrator access required'
      using errcode = '42501';
  end if;

  select coalesce(array_agg(lower(btrim(term))), array[]::text[])
  into normalized_terms
  from unnest(coalesce(search_terms, array[]::text[])) as input_terms(term)
  where length(btrim(term)) > 0;

  foreach allowed_table in array array[
    'profiles',
    'conference_requests',
    'function_requests',
    'parking_requests',
    'vehicle_requests',
    'vehicle_approved_schedule',
    'driver_requests',
    'zoom_requests',
    'teams_requests',
    'liaison_requests',
    'supplies_requests',
    'supplies_items',
    'notifications',
    'data_registry',
    'directory_register',
    'admin_budget_items',
    'admin_budget_expenses',
    'receiving_reports',
    'purchase_orders',
    'document_transmittals',
    'paid_rfp_transmittals',
    'material_issuances',
    'driver_trip_tickets',
    'driver_monthly_lto',
    'driver_trip_kpi',
    'driver_feedback',
    'fleet_breakdown_reports',
    'fleet_monthly_kpis',
    'vehicle_drivers',
    'fleet_vehicles',
    'company_vehicles',
    'asset_registry',
    'lto_or_renewals',
    'vehicle_insurance_policies',
    'building_submeter_batches',
    'building_submeter_readings',
    'building_utility_records'
  ] loop
    if not (allowed_table = any(coalesce(target_tables, array[]::text[]))) then
      continue;
    end if;

    if to_regclass(format('public.%I', allowed_table)) is null then
      table_name := allowed_table;
      match_count := -1;
      records := '[]'::jsonb;
      return next;
      continue;
    end if;

    query := format(
      'select coalesce(max(total_count), 0)::bigint, ' ||
      'coalesce(jsonb_agg(row_data order by sort_value desc nulls last), ''[]''::jsonb) ' ||
      'from (' ||
      '  select count(*) over() as total_count, to_jsonb(t) as row_data, ' ||
      '         coalesce(to_jsonb(t)->>''updated_at'', to_jsonb(t)->>''created_at'', ' ||
      '                  to_jsonb(t)->>''request_date'') as sort_value ' ||
      '  from public.%I as t ' ||
      '  where not exists (' ||
      '    select 1 from unnest($1) as terms(term) ' ||
      '    where strpos(lower(to_jsonb(t)::text), term) = 0' ||
      '  ) ' ||
      '  order by sort_value desc nulls last ' ||
      '  limit 8' ||
      ') as matched',
      allowed_table
    );

    execute query into found_count, found_records using normalized_terms;
    table_name := allowed_table;
    match_count := found_count;
    records := found_records;
    return next;
  end loop;
end;
$$;

revoke all on function public.mae_search_supabase_data(text[], text[]) from public;
revoke all on function public.mae_search_supabase_data(text[], text[]) from anon;
grant execute on function public.mae_search_supabase_data(text[], text[]) to authenticated;

commit;
