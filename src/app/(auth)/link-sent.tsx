export function LinkSent({ email, shownLink, action }: { email?: string; shownLink?: string; action: string }) {
  if (shownLink) {
    return (
      <div role="status" className="grid gap-4">
        <p>
          On your own computer, the link is shown here. The online site sends it by email instead.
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
