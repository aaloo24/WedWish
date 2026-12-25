export function LinkSent({ email, shownLink, action }: { email?: string; shownLink?: string; action: string }) {
  if (shownLink) {
    return (
      <div role="status" className="grid gap-4">
        <p>
          Email is not connected yet, so your link is shown here. This happens only while WedWish runs on your own
          computer.
        </p>
        <a href={shownLink} className="button button-main">
          {action}
        </a>
      </div>
    );
  }
  return (
    <p role="status">
      If <strong className="[overflow-wrap:anywhere]">{email}</strong> has an account, a link is on its way. Check your
      Spam folder too.
    </p>
  );
}
