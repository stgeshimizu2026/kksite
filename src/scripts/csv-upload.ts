export function bindCsvUpload(endpoint: string) {
  const form = document.querySelector<HTMLFormElement>('#csv');
  const file = document.querySelector<HTMLInputElement>('#file');
  const msg = document.querySelector<HTMLElement>('#msg');
  const button = form?.querySelector<HTMLButtonElement>('button');
  if (!form || !file || !msg || !button) return;
  let busy = false;
  const show = (text: string) => { msg.classList.remove('hidden'); msg.textContent = text; };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const selected = file.files?.[0];
    if (!selected) { show('CSVファイルを選択してください。'); return; }
    busy = true; button.disabled = true; file.disabled = true;
    show('登録処理中です。');
    let success = false;
    try {
      const fd = new FormData(); fd.set('file', selected);
      const r = await fetch(endpoint, {method:'POST', body:fd});
      const j = await r.json().catch(() => null);
      if (!j || r.redirected) { show('登録結果を確認できません。登録済み一覧を確認してから再試行してください。'); return; }
      if (!r.ok) { show((j.error || '登録に失敗しました。') + ' CSVを選び直して再登録できます。'); return; }
      if (typeof j.message !== 'string') { show('登録結果を確認できません。登録済み一覧を確認してください。'); return; }
      success = true;
      show(j.message + ' 一覧を更新します。');
      window.setTimeout(() => window.location.reload(), 1000);
    } catch {
      show('通信に失敗しました。登録済み一覧を確認してから再試行してください。');
    } finally {
      if (!success) { busy = false; button.disabled = false; file.disabled = false; file.value = ''; }
    }
  });
}
