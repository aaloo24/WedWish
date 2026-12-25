import Image from "next/image";
import { CalendarIcon, PinIcon } from "./icons";

type CoupleBannerProps = {
  firstName: string;
  secondName: string;
  date: string;
  venue: string;
  photo: string | null;
  /** The guest page uses the names as its main heading and shows everything larger. */
  large?: boolean;
};

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "Date to come";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    Date.UTC(year, month - 1, day),
  );
}

/** The top of a wedding page: photo in a golden arch, names, date and venue. */
export function CoupleBanner({ firstName, secondName, date, venue, photo, large }: CoupleBannerProps) {
  const first = firstName.trim() || "Your name";
  const second = secondName.trim() || "Your name";
  const Names = large ? "h1" : "p";
  const arch = "size-full rounded-[50%_50%_16px_16px/40%_40%_16px_16px]";

  return (
    <div className="relative overflow-clip bg-[radial-gradient(70%_90%_at_80%_20%,#ffedc4,rgb(255_237_196/0)),linear-gradient(120deg,#fbc3c8,#ffd6bf_60%,#ffe2b0)]">
      <Image
        src="/art/flora.webp"
        alt=""
        width={900}
        height={820}
        className="absolute -top-[34%] -right-[9%] w-[min(46%,430px)] rotate-[18deg]"
      />
      <Image
        src="/art/flora.webp"
        alt=""
        width={900}
        height={820}
        className="absolute -bottom-[36%] -left-[11%] w-[min(46%,430px)] -rotate-[24deg]"
      />
      <div className="relative flex flex-col items-center justify-center gap-4 px-6 py-9 text-center sm:flex-row sm:gap-[clamp(22px,4vw,56px)] sm:text-left">
        <div
          className={`aspect-4/5 ${large ? "w-[clamp(170px,24vw,290px)]" : "w-[clamp(120px,14vw,190px)]"} shrink-0 rounded-[50%_50%_22px_22px/40%_40%_22px_22px] bg-[linear-gradient(135deg,#fff0c4,#e0a040_40%,#ffe9b0_60%,#c9852f)] p-[7px] shadow-lift`}
        >
          {photo ? (
            // The photo is already shrunk, so next/image has nothing to optimise.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={`${first} and ${second}`} className={`${arch} object-cover object-[50%_25%]`} />
          ) : (
            <div
              aria-hidden="true"
              className={`${arch} grid place-items-center bg-[linear-gradient(180deg,#fff6ee,#ffe1d6)] font-script text-[30px] whitespace-nowrap sm:text-[40px] text-wine`}
            >
              {first[0]} &amp; {second[0]}
            </div>
          )}
        </div>
        <div className="grid min-w-0 justify-items-center gap-2 sm:justify-items-start">
          <Names
            className={`py-1 font-script font-normal ${large ? "text-[clamp(46px,7vw,92px)]" : "text-[clamp(38px,4.4vw,62px)]"} leading-none tracking-normal [overflow-wrap:anywhere] text-[#7a1a3d]`}
          >
            {first} &amp; {second}
          </Names>
          <p className="flex flex-wrap justify-center gap-x-5 gap-y-1 font-medium sm:justify-start">
            <span className="flex items-center gap-2">
              <CalendarIcon /> {formatDate(date)}
            </span>
            <span className="flex items-center gap-2">
              <PinIcon /> {venue.trim() || "Venue to come"}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
