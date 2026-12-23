function escapeHtml(val: string) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeFileSlug(name: string) {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'Member'
  );
}

function triggerDocDownload(filename: string, innerHtml: string) {
  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(filename)}</title>
  <style>
    body { font-family: Calibri, Arial, sans-serif; color: #111b12; line-height: 1.5; margin: 32px; }
    .header { border-bottom: 3px solid #59B347; padding-bottom: 14px; margin-bottom: 22px; }
    .brand { font-size: 24px; font-weight: bold; color: #59B347; letter-spacing: 0.5px; }
    .sub { font-size: 12px; color: #526653; margin-top: 2px; }
    h2 { font-size: 18px; color: #111b12; margin: 0 0 10px 0; }
    .box { background-color: #f4fbe8; border: 1px solid #8DC440; padding: 16px 20px; margin: 18px 0; }
    .code { font-family: Consolas, 'Courier New', monospace; font-size: 22px; font-weight: bold; color: #255020; letter-spacing: 2px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2eadb; font-size: 13px; }
    td.label { width: 35%; font-weight: bold; color: #435544; }
    .steps { margin: 16px 0; padding-left: 20px; font-size: 13px; }
    .steps li { margin-bottom: 6px; }
    .codes-grid td { font-family: Consolas, 'Courier New', monospace; font-size: 15px; font-weight: bold; text-align: center; border: 1px solid #cceb9d; background: #f4fbe8; padding: 10px; color: #255020; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #dde6d6; font-size: 11px; color: #667a67; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">DYNOMOVES</div>
    <div class="sub">DynoMoves Team Tracker &amp; Internal Workspace</div>
  </div>
  ${innerHtml}
  <div class="footer">
    Confidential — Intended only for the named DynoMoves team member. Please delete this file after signing in and setting your private password.
  </div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.doc') ? filename : `${filename}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadPasswordResetDoc(opts: {
  userName: string;
  phone: string;
  temporaryPassword: string;
  adminName: string;
  workspaceUrl?: string;
}) {
  const url = opts.workspaceUrl || window.location.origin;
  const issuedAt = new Date().toLocaleString();
  const filename = `DynoMoves-Password-Reset-${safeFileSlug(opts.userName)}.doc`;

  triggerDocDownload(
    filename,
    `
    <h2>Password Reset Credentials</h2>
    <p style="font-size:13px;">Hi <strong>${escapeHtml(opts.userName)}</strong>,</p>
    <p style="font-size:13px;">Your DynoMoves Workspace Administrator has issued a one-time temporary password for your account.</p>

    <table>
      <tr><td class="label">Team Member</td><td>${escapeHtml(opts.userName)}</td></tr>
      <tr><td class="label">Registered Phone</td><td>${escapeHtml(opts.phone)}</td></tr>
      <tr><td class="label">Workspace URL</td><td><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></td></tr>
      <tr><td class="label">Issued By</td><td>${escapeHtml(opts.adminName)}</td></tr>
      <tr><td class="label">Issued On</td><td>${escapeHtml(issuedAt)}</td></tr>
    </table>

    <div class="box">
      <div style="font-size:11px; text-transform:uppercase; color:#435544; font-weight:bold; margin-bottom:6px;">
        One-Time Temporary Password
      </div>
      <div class="code">${escapeHtml(opts.temporaryPassword)}</div>
    </div>

    <h3 style="font-size:14px; margin-top:20px;">How to sign back in:</h3>
    <ol class="steps">
      <li>Open <strong>${escapeHtml(url)}</strong> in your browser.</li>
      <li>Sign in using your registered phone number (<strong>${escapeHtml(opts.phone)}</strong>) and the temporary password above.</li>
      <li>You will immediately be prompted to set a new private password (at least 8 characters).</li>
    </ol>
    `
  );
}

export function downloadRecoveryCodesDoc(opts: {
  userName: string;
  phone: string;
  codes: string[];
  workspaceUrl?: string;
}) {
  const url = opts.workspaceUrl || window.location.origin;
  const generatedAt = new Date().toLocaleString();
  const filename = `DynoMoves-Recovery-Codes-${safeFileSlug(opts.userName)}.doc`;

  const rows: string[] = [];
  for (let i = 0; i < opts.codes.length; i += 2) {
    const left = opts.codes[i] ? `<td>${escapeHtml(opts.codes[i])}</td>` : '<td></td>';
    const right = opts.codes[i + 1] ? `<td>${escapeHtml(opts.codes[i + 1])}</td>` : '<td></td>';
    rows.push(`<tr>${left}${right}</tr>`);
  }

  triggerDocDownload(
    filename,
    `
    <h2>Emergency Recovery Codes</h2>
    <p style="font-size:13px;">Keep this document in a safe place. Each recovery code below can be used <strong>once</strong> to reset your password if you are ever locked out.</p>

    <table>
      <tr><td class="label">Account Holder</td><td>${escapeHtml(opts.userName)}</td></tr>
      <tr><td class="label">Registered Phone</td><td>${escapeHtml(opts.phone)}</td></tr>
      <tr><td class="label">Workspace URL</td><td><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></td></tr>
      <tr><td class="label">Generated On</td><td>${escapeHtml(generatedAt)}</td></tr>
    </table>

    <table class="codes-grid">
      ${rows.join('')}
    </table>

    <h3 style="font-size:14px; margin-top:20px;">How to use a recovery code:</h3>
    <ol class="steps">
      <li>Go to <strong>${escapeHtml(url)}</strong> and click <strong>Forgot password?</strong>.</li>
      <li>Select <strong>Use Recovery Code</strong>.</li>
      <li>Enter your phone number, one unused code from above, and choose your new password.</li>
    </ol>
    `
  );
}
