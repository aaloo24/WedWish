/** Turns plain words into an email that looks like WedWish. Everything is escaped, so names and notes stay text. */
export type EmailContent = {
  title: string;
  paragraphs: string[];
  /** A message written by the couple, shown apart from our own words. */
  quote?: string;
  button?: { label: string; link: string };
  footer: string;
};

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`).replaceAll("\n", "<br>");

export function writeEmail({ title, paragraphs, quote, button, footer }: EmailContent) {
  const text = [
    title,
    ...paragraphs,
    ...(quote ? [`"${quote}"`] : []),
    ...(button ? [`${button.label}:\n${button.link}`] : []),
    "--",
    footer,
  ].join("\n\n");

  const line = (words: string) => `<p style="margin:0 0 16px">${escape(words)}</p>`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title></head>
<body style="margin:0;padding:24px 12px;background:#ffe9e0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#4a1a2c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffaf6;border-radius:20px">
<tr><td style="padding:32px 28px">
<p style="margin:0 0 20px;font-family:Georgia,serif;font-size:20px;color:#8c1d45">WedWish</p>
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:26px;line-height:1.25;font-weight:normal">${escape(title)}</h1>
${paragraphs.map(line).join("\n")}
${quote ? `<p style="margin:0 0 16px;padding:16px;background:#ffe2a4;border-radius:12px">${escape(quote)}</p>` : ""}
${
  button
    ? `<p style="margin:24px 0"><a href="${escape(button.link)}" style="display:inline-block;padding:14px 26px;background:#8c1d45;color:#ffffff;text-decoration:none;border-radius:12px;font-weight:bold">${escape(button.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#7d5560;word-break:break-all">If the button does not work, open this address:<br>${escape(button.link)}</p>`
    : ""
}
<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #f3d5c8;font-size:13px;color:#7d5560">${escape(footer)}</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
  return { text, html };
}
