export function LinkNotice({ email, shownLink, sure }: { email?: string; shownLink?: string; sure: boolean }) {
  if (shownLink) {
    return (
      <div role="status" className="grid justify-items-start gap-4">
        <p>
          On your own computer, the link is shown here. The online site sends it by email instead.
        </p>
        <a href={shownLink} className="button button-main">
          Open my link
        </a>
      </div>
    );
  }
  return (
    <p role="status">
      {sure ? "We sent a link to " : "If you have used this email here, we sent a link to "}
      <strong className="[overflow-wrap:anywhere]">{email}</strong>. Check your Spam folder too. It works for one day.
    </p>
  );
}
