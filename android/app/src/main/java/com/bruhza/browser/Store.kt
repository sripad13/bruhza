package com.bruhza.browser

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class Workspace(val id: String, val name: String, val color: Int)
data class Dial(val name: String, val url: String)
data class SavedItem(val title: String, val url: String)
data class SavedTab(val url: String, val title: String, val ws: String, val container: String? = null)
data class TabCollection(val name: String, val items: MutableList<SavedItem>, var updated: Long = 0, var deleted: Boolean = false)
data class Feed(val url: String, val title: String)
data class SavedSession(val name: String, val urls: List<String>, val saved: Long)

/** Everything Bruhza remembers between launches, kept in private SharedPreferences. */
class Store(ctx: Context) {
    private val p = ctx.getSharedPreferences("bruhza", Context.MODE_PRIVATE)

    var shieldsOn: Boolean
        get() = p.getBoolean("shields", true)
        set(v) = p.edit().putBoolean("shields", v).apply()
    var allowSites: Set<String>
        get() = p.getStringSet("allow", emptySet())!!.toSet()
        set(v) = p.edit().putStringSet("allow", v).apply()
    var totalBlocked: Long
        get() = p.getLong("total", 0)
        set(v) = p.edit().putLong("total", v).apply()
    var vpnOn: Boolean
        get() = p.getBoolean("vpnOn", false)
        set(v) = p.edit().putBoolean("vpnOn", v).apply()
    var vpnProxy: String
        get() = p.getString("vpnProxy", "")!!
        set(v) = p.edit().putString("vpnProxy", v).apply()
    var aiKey: String
        get() = p.getString("aiKey", "")!!
        set(v) = p.edit().putString("aiKey", v).apply()
    var aiModel: String
        get() = p.getString("aiModel", "claude-sonnet-5-5")!!
        set(v) = p.edit().putString("aiModel", v).apply()
    var search: String
        get() = p.getString("search", "brave")!!
        set(v) = p.edit().putString("search", v).apply()
    var sleepMinutes: Int
        get() = p.getInt("sleep", 15)
        set(v) = p.edit().putInt("sleep", v).apply()
    var activeWs: String
        get() = p.getString("activeWs", "w")!!
        set(v) = p.edit().putString("activeWs", v).apply()
    var batterySaver: Boolean
        get() = p.getBoolean("batterySaver", true)
        set(v) = p.edit().putBoolean("batterySaver", v).apply()
    var torMode: Boolean
        get() = p.getBoolean("torMode", false)
        set(v) = p.edit().putBoolean("torMode", v).apply()
    var syncOn: Boolean
        get() = p.getBoolean("syncOn", false)
        set(v) = p.edit().putBoolean("syncOn", v).apply()
    var syncServer: String
        get() = p.getString("syncServer", "")!!
        set(v) = p.edit().putString("syncServer", v).apply()
    var syncPass: String
        get() = p.getString("syncPass", "")!!
        set(v) = p.edit().putString("syncPass", v).apply()
    var deviceName: String
        get() = p.getString("deviceName", "")!!
        set(v) = p.edit().putString("deviceName", v).apply()
    val deviceId: String
        get() = p.getString("deviceId", null) ?: java.util.UUID.randomUUID().toString().also { p.edit().putString("deviceId", it).apply() }
    var lastSync: Long
        get() = p.getLong("lastSync", 0)
        set(v) = p.edit().putLong("lastSync", v).apply()
    var syncError: String
        get() = p.getString("syncError", "")!!
        set(v) = p.edit().putString("syncError", v).apply()
    var devicesJson: String
        get() = p.getString("devices", "[]")!!
        set(v) = p.edit().putString("devices", v).apply()
    var feedRead: Set<String>
        get() = p.getStringSet("feedRead", emptySet())!!.toSet()
        set(v) = p.edit().putStringSet("feedRead", v.toList().takeLast(1000).toSet()).apply()

    fun feeds(): MutableList<Feed> {
        val a = JSONArray(p.getString("feeds", "[]")!!)
        return MutableList(a.length()) { a.getJSONObject(it).let { o -> Feed(o.getString("url"), o.optString("title")) } }
    }
    fun saveFeeds(list: List<Feed>) {
        val a = JSONArray(); list.forEach { a.put(JSONObject().put("url", it.url).put("title", it.title)) }
        p.edit().putString("feeds", a.toString()).apply()
    }

    var activeIndex: Int
        get() = p.getInt("activeIndex", -1)
        set(v) = p.edit().putInt("activeIndex", v).apply()

    private fun day() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    val todayBlocked: Long
        get() = if (p.getString("todayDate", "") == day()) p.getLong("todayCount", 0) else 0
    fun addBlocked(n: Int) {
        val d = day()
        val today = if (p.getString("todayDate", "") == d) p.getLong("todayCount", 0) else 0
        p.edit().putLong("total", totalBlocked + n).putString("todayDate", d).putLong("todayCount", today + n).apply()
    }

    fun workspaces(): MutableList<Workspace> {
        val raw = p.getString("workspaces", null) ?: return mutableListOf(
            Workspace("w", "Work", 0xFFD4F20A.toInt()),
            Workspace("p", "Personal", 0xFFB79CFF.toInt()),
            Workspace("s", "Shopping", 0xFF5FE3B0.toInt())
        )
        val a = JSONArray(raw)
        return MutableList(a.length()) { a.getJSONObject(it).let { o -> Workspace(o.getString("id"), o.getString("name"), o.getInt("color")) } }
    }
    fun saveWorkspaces(list: List<Workspace>) {
        val a = JSONArray(); list.forEach { a.put(JSONObject().put("id", it.id).put("name", it.name).put("color", it.color)) }
        p.edit().putString("workspaces", a.toString()).apply()
    }

    fun dials(): MutableList<Dial> {
        val raw = p.getString("dials", null) ?: return mutableListOf(
            Dial("YouTube", "https://m.youtube.com"), Dial("Gmail", "https://mail.google.com"),
            Dial("Wikipedia", "https://www.wikipedia.org"), Dial("Reddit", "https://www.reddit.com"),
            Dial("GitHub", "https://github.com"), Dial("News", "https://news.google.com"),
            Dial("Maps", "https://maps.google.com"), Dial("X", "https://x.com")
        )
        val a = JSONArray(raw)
        return MutableList(a.length()) { a.getJSONObject(it).let { o -> Dial(o.getString("name"), o.getString("url")) } }
    }
    fun saveDials(list: List<Dial>) {
        val a = JSONArray(); list.forEach { a.put(JSONObject().put("name", it.name).put("url", it.url)) }
        p.edit().putString("dials", a.toString()).apply()
    }

    /** Collections. Each keeps an `updated` time so sync can pick the newest version. */
    fun collections(): MutableList<TabCollection> {
        val o = JSONObject(p.getString("collections", "{}")!!)
        val out = mutableListOf<TabCollection>()
        for (k in o.keys()) {
            val v = o.get(k)
            val (arr, updated, deleted) = if (v is JSONArray) Triple(v, 0L, false)
                else (v as JSONObject).let { Triple(it.optJSONArray("items") ?: JSONArray(), it.optLong("updated"), it.optBoolean("deleted")) }
            out += TabCollection(k, MutableList(arr.length()) { arr.getJSONObject(it).let { i -> SavedItem(i.optString("title"), i.getString("url")) } }, updated, deleted)
        }
        return out
    }
    fun collectionsJson(list: List<TabCollection>): JSONObject {
        val o = JSONObject()
        for (c in list) {
            val a = JSONArray(); c.items.forEach { a.put(JSONObject().put("title", it.title).put("url", it.url)) }
            o.put(c.name, JSONObject().put("items", a).put("updated", c.updated).put("deleted", c.deleted))
        }
        return o
    }
    fun saveCollections(list: List<TabCollection>) {
        p.edit().putString("collections", collectionsJson(list).toString()).apply()
    }
    fun saveCollectionsJson(o: JSONObject) { p.edit().putString("collections", o.toString()).apply() }

    /** Named sets of open pages, newest first. */
    fun sessions(): List<SavedSession> {
        val arr = JSONArray(p.getString("sessions", "[]")!!)
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            val urls = o.getJSONArray("urls")
            SavedSession(o.getString("name"), (0 until urls.length()).map { urls.getString(it) }, o.optLong("saved"))
        }
    }

    fun saveSessions(list: List<SavedSession>) {
        val arr = JSONArray()
        list.take(20).forEach { s ->
            arr.put(JSONObject().put("name", s.name).put("urls", JSONArray(s.urls)).put("saved", s.saved))
        }
        p.edit().putString("sessions", arr.toString()).apply()
    }

    var cleanLinks: Boolean
        get() = p.getBoolean("cleanLinks", true)
        set(v) = p.edit().putBoolean("cleanLinks", v).apply()

    /** Folder sync: content URI of the folder that holds the encrypted sync file. Empty when using the server. */
    var syncFolder: String
        get() = p.getString("syncFolder", "")!!
        set(v) = p.edit().putString("syncFolder", v).apply()

    /** Daily time limits in minutes, keyed by site. */
    var focusLimits: JSONObject
        get() = JSONObject(p.getString("focusLimits", "{}")!!)
        set(v) = p.edit().putString("focusLimits", v.toString()).apply()

    /** Seconds used per site, per day. Only today is kept. */
    var focusUsage: JSONObject
        get() = JSONObject(p.getString("focusUsage", "{}")!!)
        set(v) = p.edit().putString("focusUsage", v.toString()).apply()

    /** When a site's limit was last lifted, as epoch milliseconds. */
    var focusSnoozed: JSONObject
        get() = JSONObject(p.getString("focusSnoozed", "{}")!!)
        set(v) = p.edit().putString("focusSnoozed", v.toString()).apply()

    fun savedTabs(): List<SavedTab> {
        val a = JSONArray(p.getString("tabs", "[]")!!)
        return List(a.length()) { a.getJSONObject(it).let { o -> SavedTab(o.getString("url"), o.optString("title"), o.getString("ws"), o.optString("container").ifEmpty { null }) } }
    }
    fun saveTabs(list: List<SavedTab>) {
        val a = JSONArray(); list.forEach { a.put(JSONObject().put("url", it.url).put("title", it.title).put("ws", it.ws).put("container", it.container ?: "")) }
        p.edit().putString("tabs", a.toString()).apply()
    }
}
