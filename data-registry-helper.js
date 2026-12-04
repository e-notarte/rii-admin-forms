/**
 * Data Registry Dynamic Synchronizer
 * Automatically pulls Companies and Departments from Data Registry records (localStorage)
 * and populates form dropdowns with live filtering.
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

  function getCompanies() {
    const records = getRegistryRecords();
    const registered = records.filter(r => r.type === 'Company');
    if (registered.length > 0) {
      return registered.map(r => ({
        code: r.code,
        name: r.name.includes(r.code) ? r.name : `${r.name} (${r.code})`
      }));
    }
    return DEFAULT_COMPANIES;
  }

  function getDepartments(selectedCompany) {
    const records = getRegistryRecords();
    const registered = records.filter(r => r.type === 'Department');
    const source = registered.length > 0 ? registered.map(r => ({
      code: r.code,
      name: r.name || r.code,
      company: r.company || (r.details && r.details.includes('Company:') ? r.details.split('Company:')[1].trim() : 'ALL')
    })) : DEFAULT_DEPARTMENTS;

    if (!selectedCompany) {
      return source;
    }

    const filtered = source.filter(d => {
      if (!d.company || d.company === 'ALL') return true;
      return d.company.toUpperCase() === selectedCompany.toUpperCase();
    });

    return filtered.length > 0 ? filtered : source;
  }

  function getExpenseAccounts() {
    const records = getRegistryRecords();
    return records
      .filter(r => r.type === 'Expense Account')
      .map(r => ({
        code: r.code || '',
        name: r.name || r.code || '',
        label: r.code && r.name && !r.name.includes(r.code) ? `${r.code} - ${r.name}` : (r.name || r.code)
      }));
  }

  function syncFormDropdowns() {
    const pairs = [
      { comp: document.getElementById('fbCompany'), dept: document.getElementById('fbDepartment') },
      { comp: document.getElementById('pcCompany'), dept: document.getElementById('pcDepartment') },
      { comp: document.getElementById('company'), dept: document.getElementById('department') },
      { comp: document.querySelector('select[name="company"]'), dept: document.querySelector('select[name="department"]') }
    ];

    const companies = getCompanies();

    pairs.forEach(({ comp: compSelect, dept: deptSelect }) => {
      if (!compSelect) return;
      const currentCompVal = compSelect.value;

      // Build company options
      let compHtml = '<option value="" disabled selected>-- Select Company --</option>';
      companies.forEach(c => {
        compHtml += `<option value="${escapeHtml(c.code)}">${escapeHtml(c.name)}</option>`;
      });
      compSelect.innerHTML = compHtml;
      if (currentCompVal && companies.some(c => c.code === currentCompVal)) {
        compSelect.value = currentCompVal;
      }

      // Helper to populate department select
      const updateDepts = (companyCode) => {
        if (!deptSelect) return;
        const currentDeptVal = deptSelect.value;
        const depts = getDepartments(companyCode);

        let deptHtml = '<option value="" disabled selected>-- Select Department --</option>';
        depts.forEach(d => {
          deptHtml += `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`;
        });
        deptSelect.innerHTML = deptHtml;
        if (currentDeptVal && depts.some(d => d.name === currentDeptVal)) {
          deptSelect.value = currentDeptVal;
        }
      };

      // Initial department population
      updateDepts(compSelect.value);

      // On company change listener
      if (!compSelect.dataset.registryBound) {
        compSelect.addEventListener('change', function () {
          updateDepts(this.value);
        });
        compSelect.dataset.registryBound = 'true';
      }
    });

    // Also sync pcDeptFilter if present
    const pcDeptFilter = document.getElementById('pcDeptFilter');
    if (pcDeptFilter) {
      const curFilter = pcDeptFilter.value || 'ALL';
      const allDepts = getDepartments();
      let fHtml = '<option value="ALL">All Departments</option>';
      allDepts.forEach(d => {
        fHtml += `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`;
      });
      pcDeptFilter.innerHTML = fHtml;
      pcDeptFilter.value = curFilter;
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
        return rows;
      }
    } catch (err) {
      console.warn('Data Registry Supabase sync notice:', err?.message || err);
    }
    return null;
  }

  // Expose globally
  window.DataRegistryHelper = {
    getCompanies,
    getDepartments,
    getExpenseAccounts,
    syncFormDropdowns,
    refreshFromSupabase
  };

  // Run on DOM load (local cache immediately, then live sync from Supabase)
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
