import { X, Bell, CheckCheck } from 'lucide-react';

interface Notification {
  notifId: number;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  notifications: Notification[];
  onMarkRead: (id: number) => void;
}

export default function NotificationPanel({ open, onClose, notifications, onMarkRead }: Props) {
  const unread = notifications.filter((n) => !n.isRead);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40"
          onClick={onClose}
        />
      )}
      <div
        className={`fixed top-0 right-0 h-full w-80 bg-gray-900 border-l border-gray-800 z-50 transform transition-transform duration-200 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-solar-400" />
            <h2 className="font-semibold text-white">Notifications</h2>
            {unread.length > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {unread.length}
              </span>
            )}
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto h-[calc(100%-60px)]">
          {notifications.length === 0 ? (
            <div className="text-center text-gray-600 text-sm py-12">
              No notifications yet
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.notifId}
                className={`px-4 py-3 border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors ${
                  !n.isRead ? 'bg-solar-500/5' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm flex-1 ${n.isRead ? 'text-gray-400' : 'text-gray-200'}`}>
                    {n.message}
                  </p>
                  {!n.isRead && (
                    <button
                      onClick={() => onMarkRead(n.notifId)}
                      className="p-1 text-gray-500 hover:text-solar-400 shrink-0"
                      title="Mark as read"
                    >
                      <CheckCheck className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-gray-600 mt-1">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
