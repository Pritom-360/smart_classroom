import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../portal/client';

export default function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);

  const load = async () => {
    if (!user) return;
    try {
      const data = await api('/api/notifications', { auth: true });
      setItems(data.notifications || []);
    } catch {
      /* signed-out or API offline */
    }
  };

  useEffect(() => {
    load();
    if (!user) return undefined;
    const timer = setInterval(load, 40000);
    return () => clearInterval(timer);
  }, [user]);

  if (!user) return null;
  const unread = items.filter((item) => !item.isRead).length;

  const mark = async (id) => {
    await api('/api/notifications', { auth: true, method: 'POST', body: id ? { op: 'read', id } : { op: 'read-all' } });
    load();
  };

  return (
    <div className="relative">
      <button type="button" aria-label="Notifications" onClick={() => setOpen((value) => !value)} className="relative w-8 h-8 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center">
        <Bell className="w-4 h-4" />
        {unread > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#DC2626]" />}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[80vw] bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-xl shadow-lg p-3 z-[60]">
          <div className="flex justify-between text-xs mb-2">
            <button type="button" onClick={() => mark('')}>Mark all read</button>
            <button type="button" onClick={async () => { await api('/api/notifications', { auth: true, method: 'POST', body: { op: 'clear' } }); load(); }}>Clear</button>
          </div>
          <div className="max-h-72 overflow-auto space-y-2">
            {!items.length && <p className="text-sm text-[#6B7C77]">No notifications.</p>}
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`block w-full text-left text-sm rounded-lg p-2 ${item.isRead ? 'opacity-60' : 'bg-[#E8F0EE] dark:bg-[#1A2B27]'}`}
                onClick={() => {
                  mark(item.id);
                  if (item.link) window.location.href = item.link.startsWith('http') ? item.link : `/app/#${item.link}`;
                }}
              >
                {item.message}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
