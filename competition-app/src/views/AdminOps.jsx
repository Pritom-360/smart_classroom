import { useSearchParams } from 'react-router-dom';
import AdminMentor from './AdminMentor';
import AdminSeo from './AdminSeo';
import AdminSecurity from './AdminSecurity';
import { AdminPage, AdminTabs } from '../components/AdminKit';

export default function AdminOps() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'ai';
  const setTab = (next) => {
    const copy = new URLSearchParams(params);
    if (next === 'ai') copy.delete('tab');
    else copy.set('tab', next);
    setParams(copy);
  };

  return (
    <AdminPage title="AI, SEO & Security" hint="Quotas, search indexability, and the WAF live here.">
      <AdminTabs tabs={[['ai', 'AI quotas'], ['seo', 'SEO'], ['security', 'Security']]} value={tab} onChange={setTab} />
      {tab === 'ai' && <AdminMentor embedded />}
      {tab === 'seo' && <AdminSeo embedded />}
      {tab === 'security' && <AdminSecurity embedded />}
    </AdminPage>
  );
}
