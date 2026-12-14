package com.bruhza.browser

import android.content.Context
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Brave-style Shields: blocks requests to known ad and tracker domains.
 * Ships with a small starter list and downloads the full StevenBlack hosts list (refreshed weekly).
 */
object Shields {
    private const val LIST_URL = "https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts"
    private const val WEEK = 7L * 24 * 60 * 60 * 1000

    @Volatile private var hosts: Set<String> = emptySet()
    val size get() = hosts.size

    fun load(ctx: Context) {
        val app = ctx.applicationContext
        thread(name = "shields-load") {
            val set = HashSet<String>(200_000)
            app.assets.open("blocklist.txt").bufferedReader().useLines { parse(it, set) }
            val file = File(app.filesDir, "hosts.txt")
            if (file.exists()) file.bufferedReader().useLines { parse(it, set) }
            hosts = set
            if (!file.exists() || System.currentTimeMillis() - file.lastModified() > WEEK) download(file)
        }
    }

    private fun download(file: File) {
        try {
            val c = URL(LIST_URL).openConnection() as HttpURLConnection
            c.connectTimeout = 15_000; c.readTimeout = 30_000
            if (c.responseCode != 200) return
            val tmp = File(file.parentFile, "hosts.tmp")
            c.inputStream.use { input -> tmp.outputStream().use { input.copyTo(it) } }
            tmp.renameTo(file)
            val set = HashSet<String>(hosts.size + 200_000)
            set.addAll(hosts)
            file.bufferedReader().useLines { parse(it, set) }
            hosts = set
        } catch (_: Exception) { /* offline: keep what we have */ }
    }

    private fun parse(lines: Sequence<String>, into: MutableSet<String>) {
        for (raw in lines) {
            val line = raw.substringBefore('#').trim()
            if (line.isEmpty()) continue
            val parts = line.split(Regex("\\s+"))
            val host = (if (parts.size >= 2) parts[1] else parts[0]).lowercase()
            if (host == "localhost" || host == "0.0.0.0" || host.endsWith(".localdomain") || !host.contains('.')) continue
            into.add(host)
        }
    }

    /** True when [host] or any parent domain is on the list. */
    fun isBlocked(host: String): Boolean {
        var h = host.lowercase()
        while (true) {
            if (hosts.contains(h)) return true
            val i = h.indexOf('.')
            if (i < 0) return false
            h = h.substring(i + 1)
            if (!h.contains('.')) return false
        }
    }
}
