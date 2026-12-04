/**
 * Data Registry Dynamic Synchronizer
 * Pulls Companies, Departments, Projects, Expense Accounts, Suppliers, and Lessees
 * from Supabase `public.data_registry` (with localStorage cache) and keeps every
 * dropdown across Admin Dashboard and all User Request Forms in sync.
 */
(function () {
  const SUPABASE_URL = 'https://toumsirfqtvdzdrnhncw.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRvdW1zaXJmcXR2ZHpkcm5obmN3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk2NDQyMjksImV4cCI6MjEwNTIyMDIyOX0.7lcrL4AOVR4MeWJjybb-5wmzGoey3qHHfvc1_or9pG4';

  const DEFAULT_COMPANIES = [
    { code: 'RBI', name: 'R-II Builders, Inc. (RBI)' },
    { code: 'RMRCI', name: 'R-II Metro Rail Transport Services, Inc. (RMRCI)' },
    { code: 'PESC', name: 'Philippine Ecology Systems Corp. (PESC)' },
    { code: 'RLAND', name: 'R-Land Development Inc. (RLAND)' },
    { code: 'FRHI', name: 'First R-II Holdings Inc. (FRHI)' }
  ];

  const DEFAULT_DEPARTMENTS = [
    { code: 'ADMIN', name: 'Admin', company: 'ALL' },
    { code: 'HR', name: 'HR', company: 'ALL' },
    { code: 'PURCHASING', name: 'Purchasing', company: 'ALL' },
    { code: 'BDG', name: 'BDG', company: 'ALL' },
    { code: 'ENGINEERING', name: 'Engineering', company: 'ALL' },
    { code: 'C&C', name: 'C&C', company: 'ALL' },
    { code: 'ACCOUNTING', name: 'Accounting', company: 'ALL' },
    { code: 'FINANCE', name: 'Finance', company: 'ALL' },
    { code: 'EXECUTIVE', name: 'Executive', company: 'ALL' },
    { code: 'OPERATIONS', name: 'Operations', company: 'ALL' },
    { code: 'CRMD', name: 'CRMD', company: 'ALL' },
    { code: 'ESSH', name: 'ESSH', company: 'ALL' },
    { code: 'OTP', name: 'OTP', company: 'ALL' }
  ];

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getRegistryRecords() {
    try {
      const raw = localStorage.getItem('directory_register_records');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Error reading directory_register_records:', e);
    }
    return [];
  }

  function getByType(type) {
    const target = String(type || '').toLowerCase();
    return getRegistryRecords().filter(r => String(r?.type || '').toLowerCase() === target);
  }

  function getCompanies() {
    const registered = getByType('Company');
    if (registered.length > 0) {
      return registered.map(r => ({
        code: r.code,
        name: r.name && r.code && !r.name.includes(r.code) ? `${r.name} (${r.code})` : (r.name || r.code)
      }));
    }
    return DEFAULT_COMPANIES;
  }

  function getDepartments(selectedCompany) {
    const registered = getByType('Department');
    const source = registered.length > 0 ? registered.map(r => ({
      code: r.code || r.name,
      name: r.name || r.code,
      company: r.company || (r.details && r.details.includes('Company:') ? r.details.split('Company:')[1].trim() : 'ALL')
    })) : DEFAULT_DEPARTMENTS;

    if (!selectedCompany) return source;

    const filtered = source.filter(d => {
      if (!d.company || d.company.toUpperCase() === 'ALL') return true;
      return d.company.toUpperCase() === selectedCompany.toUpperCase();
    });

    return filtered.length > 0 ? filtered : source;
  }

  function getProjects() {
    return getByType('Project').map(r => ({
      code: r.code || r.name,
      name: r.name || r.code,
      label: r.code && r.name && !r.name.includes(r.code) ? `${r.code} - ${r.name}` : (r.name || r.code)
    }));
  }

  function getProjectsAndDepartments() {
    const depts = getDepartments();
    const projects = getProjects();
    const seen = new Set();
    const combined = [];

    depts.forEach(d => {
      const val = String(d.code || d.name || '').trim();
      const label = d.name || d.code;
      const key = val.toLowerCase();
      if (val && !seen.has(key)) {
        seen.add(key);
        combined.push({ value: val, label: label, kind: 'Department' });
      }
    });

    projects.forEach(p => {
      const val = String(p.code || p.name || '').trim();
      const label = p.label || p.name || p.code;
      const key = val.toLowerCase();
      if (val && !seen.has(key)) {
        seen.add(key);
        combined.push({ value: val, label: label, kind: 'Project' });
      }
    });

    return combined;
  }

  function getExpenseAccounts() {
    return getByType('Expense Account').map(r => ({
      code: r.code || '',
      name: r.name || r.code || '',
      label: r.code && r.name && !r.name.includes(r.code) ? `${r.code} - ${r.name}` : (r.name || r.code)
    }));
  }

  function getSuppliers() {
    return getByType('Supplier').map(r => ({
      code: r.code || '',
      name: r.name || r.code || '',
      label: r.name || r.code
    }));
  }

  function getLessees() {
    return getByType('Lessee').map(r => ({
      code: r.code || '',
      name: r.name || r.code || '',
      label: r.name || r.code
    }));
  }

  // Helper to repopulate any <select> while preserving its current selection
  function populateSelect(selectEl, options, config = {}) {
    if (!selectEl) return;
    const {
      placeholder = '',
      placeholderValue = '',
      placeholderDisabled = false,
      extraTopOptions = [],
      preserveUnknown = true
    } = config;

    const currentVal = selectEl.value;
    let html = '';

    if (placeholder) {
      html += `<option value="${escapeHtml(placeholderValue)}" ${placeholderDisabled && !currentVal ? 'disabled selected' : ''}>${escapeHtml(placeholder)}</option>`;
    }

    extraTopOptions.forEach(opt => {
      html += `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`;
    });

    let matchedCurrent = false;
    options.forEach(opt => {
      const val = String(opt.value ?? '');
      const lbl = String(opt.label ?? val);
      const isMatch = currentVal && (val.toLowerCase() === currentVal.toLowerCase() || lbl.toLowerCase() === currentVal.toLowerCase());
      if (isMatch) matchedCurrent = true;
      html += `<option value="${escapeHtml(val)}" ${isMatch ? 'selected' : ''}>${escapeHtml(lbl)}</option>`;
    });

    if (preserveUnknown && currentVal && currentVal !== placeholderValue && !matchedCurrent && !extraTopOptions.some(o => o.value === currentVal)) {
      html += `<option value="${escapeHtml(currentVal)}" selected>${escapeHtml(currentVal)}</option>`;
    }

    selectEl.innerHTML = html;
    if (currentVal && (matchedCurrent || preserveUnknown || currentVal === placeholderValue || extraTopOptions.some(o => o.value === currentVal))) {
      // Restore exact value match (case-insensitive fallback)
      const exact = Array.from(selectEl.options).find(o => o.value === currentVal)
        || Array.from(selectEl.options).find(o => o.value.toLowerCase() === currentVal.toLowerCase());
      if (exact) selectEl.value = exact.value;
    }
  }

  function buildProjectDeptOptionsHtml(selectedVal) {
    const list = getProjectsAndDepartments();
    const target = String(selectedVal || '').trim();
    let matched = false;
    let html = list.map(item => {
      const isSel = target && (item.value.toLowerCase() === target.toLowerCase() || item.label.toLowerCase() === target.toLowerCase());
      if (isSel) matched = true;
      return `<option value="${escapeHtml(item.value)}" ${isSel ? 'selected' : ''}>${escapeHtml(item.label)}</option>`;
    }).join('');
    if (target && !matched) {
      html = `<option value="${escapeHtml(target)}" selected>${escapeHtml(target)}</option>` + html;
    }
    return html;
  }

  function syncFormDropdowns() {
    const companies = getCompanies();
    const allDepts = getDepartments();
    const allProjects = getProjects();
    const projDepts = getProjectsAndDepartments();
    const expenseAccounts = getExpenseAccounts();

    // 1. Paired Company + Department selects (Admin Request Form, Petty Cash, all 8 User Request Forms)
    const pairs = [
      { comp: document.getElementById('fbCompany'), dept: document.getElementById('fbDepartment') },
      { comp: document.getElementById('pcCompany'), dept: document.getElementById('pcDepartment') },
      { comp: document.getElementById('company'), dept: document.getElementById('department') },
      { comp: document.querySelector('select[name="company"]'), dept: document.querySelector('select[name="department"]') }
    ];

    const seenComp = new Set();
    pairs.forEach(({ comp: compSelect, dept: deptSelect }) => {
      if (!compSelect || seenComp.has(compSelect)) return;
      seenComp.add(compSelect);

      populateSelect(
        compSelect,
        companies.map(c => ({ value: c.code, label: c.name })),
        { placeholder: '-- Select Company --', placeholderValue: '', placeholderDisabled: true }
      );

      const updateDepts = (companyCode) => {
        if (!deptSelect) return;
        const depts = getDepartments(companyCode);
        populateSelect(
          deptSelect,
          depts.map(d => ({ value: d.name, label: d.name })),
          { placeholder: '-- Select Department --', placeholderValue: '', placeholderDisabled: true }
        );
      };

      updateDepts(compSelect.value);

      if (!compSelect.dataset.registryBound) {
        compSelect.addEventListener('change', function () {
          updateDepts(this.value);
        });
        compSelect.dataset.registryBound = 'true';
      }
    });

    // 2. Standalone Department selects (Supplies Dashboard, Purchase Order, Account Approvals)
    const deptOptions = allDepts.map(d => ({ value: d.name, label: d.name }));
    const standaloneDeptSelects = [
      { el: document.getElementById('deptSelect'), placeholder: 'Select Department', disabled: false },
      { el: document.getElementById('poDepartment'), placeholder: '-- Select Department --', disabled: true }
    ];
    standaloneDeptSelects.forEach(({ el, placeholder, disabled }) => {
      if (el) {
        populateSelect(el, deptOptions, { placeholder, placeholderValue: '', placeholderDisabled: disabled });
      }
    });

    document.querySelectorAll('select[id^="emp-dept-"]').forEach(el => {
      populateSelect(el, deptOptions, { placeholder: '-- Select Department --', placeholderValue: '', placeholderDisabled: true });
    });

    // 3. Department filter dropdowns (Petty Cash, Receiving Reports, Material Issuance)
    const deptFilterSelects = [
      { el: document.getElementById('pcDeptFilter'), label: 'All Departments' },
      { el: document.getElementById('rrDeptFilter'), label: `All Departments (${allDepts.length})` },
      { el: document.getElementById('misDeptFilter'), label: 'All Requisitioning Departments' }
    ];
    deptFilterSelects.forEach(({ el, label }) => {
      if (el) {
        populateSelect(el, deptOptions, { placeholder: label, placeholderValue: 'ALL', preserveUnknown: true });
      }
    });

    // 4. Project selects (Purchase Order)
    const poProject = document.getElementById('poProject');
    if (poProject) {
      const projOpts = allProjects.length > 0
        ? allProjects.map(p => ({ value: p.code, label: p.label }))
        : [];
      populateSelect(poProject, projOpts, {
        placeholder: projOpts.length > 0 ? '-- Select Project --' : '-- No Projects yet (Add in Data Registry) --',
        placeholderValue: '',
        placeholderDisabled: true
      });
    }

    // 5. Project | Dept selects (Document Transmittal rows, Update Transmittal modal, Update RFP modal, PO Filter)
    const projDeptOpts = projDepts.map(item => ({ value: item.value, label: item.label }));
    document.querySelectorAll('select.trn-item-dept').forEach(el => {
      const cur = el.value || (projDeptOpts[0]?.value || 'ADMIN');
      el.innerHTML = buildProjectDeptOptionsHtml(cur);
    });

    const trnEditDept = document.getElementById('trnEditDept');
    if (trnEditDept) {
      populateSelect(trnEditDept, projDeptOpts, { preserveUnknown: true });
    }

    const rfpEditDept = document.getElementById('rfpEditDept');
    if (rfpEditDept) {
      populateSelect(rfpEditDept, projDeptOpts, { preserveUnknown: true });
    }

    const poFilterDept = document.getElementById('poFilterDept');
    if (poFilterDept) {
      populateSelect(poFilterDept, projDeptOpts, { placeholder: 'All Departments / Projects', placeholderValue: 'ALL' });
    }

    // 6. Expense Account selects (Petty Cash, Receiving Report, Update RFP Modal)
    const expOpts = expenseAccounts.map(a => ({ value: a.label, label: a.label }));
    const expPlaceholder = expOpts.length > 0
      ? '-- Select Expense Account --'
      : '-- No Expense Accounts yet (Add in Data Registry) --';

    const pcExpenseAccount = document.getElementById('pcExpenseAccount');
    if (pcExpenseAccount) {
      populateSelect(pcExpenseAccount, expOpts, { placeholder: expPlaceholder, placeholderValue: '' });
    }

    const rrExpenseAccount = document.getElementById('rrExpenseAccount');
    if (rrExpenseAccount) {
      populateSelect(rrExpenseAccount, expOpts, { placeholder: expPlaceholder, placeholderValue: '' });
    }

    const rfpEditExpenseAccount = document.getElementById('rfpEditExpenseAccount');
    if (rfpEditExpenseAccount) {
      populateSelect(rfpEditExpenseAccount, expOpts, { placeholder: expPlaceholder, placeholderValue: '' });
    }

    // 7. Data Registry's own Associated Company dropdown
    const dirComp = document.getElementById('directoryCompany');
    if (dirComp) {
      populateSelect(
        dirComp,
        companies.map(c => ({ value: c.code, label: c.name })),
        { placeholder: 'All Companies', placeholderValue: 'ALL' }
      );
    }
  }

  async function refreshFromSupabase() {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/data_registry?select=*&order=created_at.desc`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        },
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) return null;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        try {
          localStorage.setItem('directory_register_records', JSON.stringify(rows));
        } catch (storageErr) {
          console.warn('Unable to cache data_registry in localStorage:', storageErr);
        }
        syncFormDropdowns();
        if (typeof window.populateRfpExpenseAccountDropdowns === 'function') {
          window.populateRfpExpenseAccountDropdowns();
        }
        return rows;
      }
    } catch (err) {
      console.warn('Data Registry Supabase sync notice:', err?.message || err);
    }
    return null;
  }

  // Expose globally
  window.DataRegistryHelper = {
    getRecords: getRegistryRecords,
    getByType,
    getCompanies,
    getDepartments,
    getProjects,
    getProjectsAndDepartments,
    getExpenseAccounts,
    getSuppliers,
    getLessees,
    buildProjectDeptOptionsHtml,
    syncFormDropdowns,
    refreshFromSupabase
  };

  function bootDataRegistryHelper() {
    syncFormDropdowns();
    refreshFromSupabase();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootDataRegistryHelper);
  } else {
    bootDataRegistryHelper();
  }

  // Re-sync if storage changes in another tab
  window.addEventListener('storage', (e) => {
    if (e.key === 'directory_register_records') {
      syncFormDropdowns();
    }
  });
})();
