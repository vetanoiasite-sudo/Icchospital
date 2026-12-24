import { useEffect, useState } from 'react';
import { adminApi, apiError } from '../../services/api';
import { TreeEditor, Toast, useToast } from './ui';

/** Site-wide settings (logo, contact details, hours, footer text …) with friendly fields. */
export default function SettingsEditor() {
  const [vals, setVals] = useState(null);
  const [toast, notify, clear] = useToast();
  useEffect(() => { adminApi.settings().then(setVals); }, []);
  if (!vals) return <p>...</p>;

  const save = async () => {
    try { await adminApi.saveSettings(vals); notify('تم حفظ الإعدادات'); } catch (e) { notify(apiError(e).message, 'err'); }
  };
  return (
    <div>
      <div className="adm-bar"><h1>إعدادات الموقع</h1><button className="adm-btn" onClick={save}>حفظ</button></div>
      <section className="adm-panel"><TreeEditor value={vals} onChange={setVals} /></section>
      <Toast msg={toast.msg} kind={toast.kind} onDone={clear} />
    </div>
  );
}
