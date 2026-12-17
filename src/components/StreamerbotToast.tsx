import React, { useEffect, useState } from 'react';
import { Ban, AlertTriangle, CheckCircle2, X } from 'lucide-react';

interface Props {
  sbConnected: boolean;
}

export const StreamerbotToast: React.FC<Props> = ({ sbConnected }) => {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
    const timer = setTimeout(() => setDismissed(true), 5000);
    return () => clearTimeout(timer);
  }, [sbConnected]);

  if (dismissed) return null;

  return (
    <div
      key={sbConnected ? 'sb-ok' : 'sb-err'}
      className={`sb-toast ${sbConnected ? 'is-success' : 'is-error'}`}
      role="alert"
    >
      {sbConnected ? (
        <CheckCircle2 size={24} className="sb-toast-icon" />
      ) : (
        <Ban size={24} className="sb-toast-icon" />
      )}

      <div className="sb-toast-body">
        <div className="sb-toast-title">
          <strong>SaburyoChat</strong>
          {sbConnected ? (
            <span aria-hidden="true">🤝</span>
          ) : (
            <AlertTriangle size={15} className="sb-toast-warn" />
          )}
          <strong>Streamer.bot</strong>
        </div>
        {!sbConnected && (
          <div className="sb-toast-desc">Error connecting to Streamer.bot.</div>
        )}
      </div>

      <button
        type="button"
        className="sb-toast-close"
        aria-label="Close"
        onClick={() => setDismissed(true)}
      >
        <X size={15} />
      </button>
    </div>
  );
};
