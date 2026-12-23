import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/newsletter-form";
import type { HomePost } from "@/components/home/types";

const fmt = new Intl.DateTimeFormat("de-CH", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Blog: ein grosser Beitrag, die nächsten als Liste, darunter der Newsletter. */
export function JournalSection({ posts }: { posts: HomePost[] }) {
  const [first, ...rest] = posts;
  return (
    <section className="hn-journal" aria-labelledby="latest-title">
      {first ? (
        <>
          <header className="hn-journal__head">
            <h2 id="latest-title" className="hn-h2">
              Aus dem Tour-Tagebuch
            </h2>
            <Link href="/blog" className="mg-link-arrow">
              Alle Beiträge
            </Link>
          </header>
          <div className="hn-journal__grid">
            <Link href={`/blog/${first.slug}`} className="hn-lead">
              <span className="hn-lead__media">
                {first.image_url ? <Image src={first.image_url} alt="" fill sizes="(max-width: 900px) 100vw, 60vw" className="hn-cover" /> : null}
              </span>
              <time dateTime={first.created_at}>{fmt.format(new Date(first.created_at))}</time>
              <h3>{first.title}</h3>
              {first.description ? <p>{first.description}</p> : null}
            </Link>
            <ul className="hn-journal__list">
              {rest.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <Link href={`/blog/${p.slug}`}>
                    <span className="hn-journal__thumb">
                      {p.image_url ? <Image src={p.image_url} alt="" fill sizes="(max-width: 900px) 34vw, 14vw" className="hn-cover" /> : null}
                    </span>
                    <span>
                      <time dateTime={p.created_at}>{fmt.format(new Date(p.created_at))}</time>
                      <h3>{p.title}</h3>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
      <div id="newsletter" className="hn-news" data-theme="dark">
        <Image
          src="/brand-assets/images/home/mauro-gilardi-durchschwung-tal.jpg"
          alt=""
          fill
          sizes="100vw"
          className="hn-cover hn-news__img"
        />
        <div className="hn-news__copy">
          <h2 className="hn-h2">Post von der Tour</h2>
          <p>Ich schreibe Dir ab und zu, wie es wirklich läuft: gute Runden, schlechte Runden, nächste Ziele. Kein Spam.</p>
          <NewsletterForm tone="light" />
        </div>
      </div>
    </section>
  );
}
