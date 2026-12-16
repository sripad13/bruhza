package com.bruhza.browser

import android.net.Uri

/** Web address that serves the closest saved copy of a page from the Internet Archive. */
const val ARCHIVE_PREFIX = "https://web.archive.org/web/"

/** Tracking codes that add nothing to where a link goes. Matches the Mac app's list. */
private val TRACKING = Regex(
    "^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_eid|mc_cid|igshid|yclid|mkt_tok|_hsenc|_hsmi|vero_id)$",
    RegexOption.IGNORE_CASE
)

/**
 * Removes tracking parameters from an http(s) link and keeps everything else exactly as written.
 * Returns the input unchanged when there is nothing to remove.
 */
fun cleanUrl(s: String): String {
    val u = Uri.parse(s)
    val scheme = u.scheme?.lowercase()
    if (scheme != "http" && scheme != "https") return s
    val raw = u.encodedQuery ?: return s
    val parts = raw.split('&')
    val kept = parts.filter { part ->
        val key = Uri.decode(part.substringBefore('='))
        !TRACKING.matches(key)
    }
    if (kept.size == parts.size) return s
    val base = s.substringBefore('?').substringBefore('#')
    val fragment = u.encodedFragment?.let { "#$it" } ?: ""
    val query = if (kept.isEmpty()) "" else "?" + kept.joinToString("&")
    return base + query + fragment
}

/** The site a page belongs to, without "www.", for daily time limits. Null for non-web pages. */
fun siteKey(url: String): String? {
    val u = Uri.parse(url)
    if (u.scheme != "http" && u.scheme != "https") return null
    return u.host?.removePrefix("www.")
}
