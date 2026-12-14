package com.bruhza.browser

import android.text.Html
import org.xmlpull.v1.XmlPullParser
import org.xmlpull.v1.XmlPullParserFactory
import java.io.StringReader
import java.net.HttpURLConnection
import java.net.URL
import java.time.OffsetDateTime
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

/** Bruhza Feeds: a small RSS / Atom reader (Vivaldi-style). */
object Feeds {
    data class Item(val title: String, val link: String, val date: Long, val feed: String)

    fun fetch(url: String): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000
        c.readTimeout = 20_000
        c.instanceFollowRedirects = true
        c.setRequestProperty("Accept", "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8")
        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) Bruhza")
        if (c.responseCode !in 200..299) throw Exception("HTTP ${c.responseCode}")
        return c.inputStream.bufferedReader().use { r ->
            val sb = StringBuilder(); val buf = CharArray(8192); var n: Int
            while (r.read(buf).also { n = it } > 0 && sb.length < 4_000_000) sb.appendRange(buf, 0, n)
            sb.toString()
        }
    }

    fun isFeed(text: String) = Regex("<(rss|feed|rdf:RDF)[\\s>]", RegexOption.IGNORE_CASE).containsMatchIn(text)

    fun discover(html: String, base: String): String? {
        val tag = Regex("<link[^>]+type=[\"']application/(?:rss|atom)\\+xml[\"'][^>]*>", RegexOption.IGNORE_CASE).find(html)?.value ?: return null
        val href = Regex("href=[\"']([^\"']+)[\"']", RegexOption.IGNORE_CASE).find(tag)?.groupValues?.get(1) ?: return null
        return try { URL(URL(base), Html.fromHtml(href, Html.FROM_HTML_MODE_LEGACY).toString()).toString() } catch (_: Exception) { null }
    }

    private fun clean(s: String) = Html.fromHtml(s, Html.FROM_HTML_MODE_LEGACY).toString().trim()

    private fun parseDate(s: String): Long {
        val t = s.trim()
        if (t.isEmpty()) return 0
        return try { ZonedDateTime.parse(t, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant().toEpochMilli() } catch (_: Exception) {
            try { OffsetDateTime.parse(t).toInstant().toEpochMilli() } catch (_: Exception) { 0 }
        }
    }

    /** Returns the feed's title and its newest items. */
    fun parse(xml: String, feedUrl: String): Pair<String, List<Item>> {
        val p = XmlPullParserFactory.newInstance().apply { isNamespaceAware = false }.newPullParser()
        p.setInput(StringReader(xml))
        var feedTitle = ""
        val items = mutableListOf<Item>()
        var inItem = false
        var title = ""; var link = ""; var date = ""; var guid = ""
        var field: String? = null
        val text = StringBuilder()
        var ev = p.eventType
        while (ev != XmlPullParser.END_DOCUMENT) {
            when (ev) {
                XmlPullParser.START_TAG -> {
                    val name = p.name.lowercase()
                    if (name == "item" || name == "entry") { inItem = true; title = ""; link = ""; date = ""; guid = "" }
                    else if (name == "link" && inItem) {
                        val href = p.getAttributeValue(null, "href")
                        val rel = p.getAttributeValue(null, "rel")
                        if (href != null && (rel == null || rel == "alternate") && link.isEmpty()) link = href
                    }
                    field = name
                    text.setLength(0)
                }
                XmlPullParser.TEXT, XmlPullParser.CDSECT -> text.append(p.text)
                XmlPullParser.END_TAG -> {
                    val name = p.name.lowercase()
                    val v = text.toString().trim()
                    if (inItem) when (name) {
                        "title" -> title = clean(v)
                        "link" -> if (link.isEmpty() && v.isNotEmpty()) link = v
                        "guid", "id" -> guid = v
                        "pubdate", "updated", "published", "dc:date" -> if (date.isEmpty()) date = v
                        "item", "entry" -> {
                            inItem = false
                            val l = try { URL(URL(feedUrl), link.ifEmpty { guid }).toString() } catch (_: Exception) { "" }
                            if (l.startsWith("http")) items += Item(title.ifEmpty { l }, l, parseDate(date), "")
                        }
                    } else if (name == "title" && feedTitle.isEmpty()) feedTitle = clean(v)
                    field = null
                    text.setLength(0)
                }
            }
            ev = p.next()
        }
        val ft = feedTitle.ifEmpty { URL(feedUrl).host }
        return ft to items.take(50).map { it.copy(feed = ft) }
    }
}
