import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/newsletter-form";
import type { HomePost } from "@/components/home/types";

/** Der neuste Beitrag und der Newsletter. */
export function JournalSection({ post }: { post: HomePost | null }) {
  return (
    <>
      {post ? (
        <section className="hn-journal" aria-labelledby="latest-title">
          <Link href={`/blog/${post.slug}`} className="hn-lead">
            <span className="hn-lead__media">
              {post.image_url ? <Image src={post.image_url} alt="" fill sizes="(max-width: 899px) 100vw, 60vw" className="hn-cover" /> : null}
            </span>
            <h2 id="latest-title" className="hn-h2">
              {post.title}
            </h2>
          </Link>
          <Link href="/blog" className="mg-btn mg-btn--dark mg-btn--lg">
            Alle Beiträge
          </Link>
        </section>
      ) : null}
      <section id="newsletter" className="hn-news" data-theme="dark" aria-labelledby="hn-news-title">
        <Image src="/brand-assets/images/home/mauro-gilardi-durchschwung-tal.jpg" alt="" fill sizes="100vw" className="hn-cover hn-news__img" />
        <div className="hn-news__copy">
          <h2 id="hn-news-title" className="hn-h2">
            Post von der Tour.
          </h2>
          <NewsletterForm tone="light" />
        </div>
      </section>
    </>
  );
}
