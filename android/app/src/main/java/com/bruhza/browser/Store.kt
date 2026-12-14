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
data class SavedTab(val url: String, val title: String, val ws: String)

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

    fun collections(): LinkedHashMap<String, MutableList<SavedItem>> {
        val out = LinkedHashMap<String, MutableList<SavedItem>>()
        val o = JSONObject(p.getString("collections", "{}")!!)
        for (k in o.keys()) {
            val a = o.getJSONArray(k)
            out[k] = MutableList(a.length()) { a.getJSONObject(it).let { i -> SavedItem(i.getString("title"), i.getString("url")) } }
        }
        return out
    }
    fun saveCollections(map: Map<String, List<SavedItem>>) {
        val o = JSONObject()
        for ((k, list) in map) {
            val a = JSONArray(); list.forEach { a.put(JSONObject().put("title", it.title).put("url", it.url)) }
            o.put(k, a)
        }
        p.edit().putString("collections", o.toString()).apply()
    }

    fun savedTabs(): List<SavedTab> {
        val a = JSONArray(p.getString("tabs", "[]")!!)
        return List(a.length()) { a.getJSONObject(it).let { o -> SavedTab(o.getString("url"), o.optString("title"), o.getString("ws")) } }
    }
    fun saveTabs(list: List<SavedTab>) {
        val a = JSONArray(); list.forEach { a.put(JSONObject().put("url", it.url).put("title", it.title).put("ws", it.ws)) }
        p.edit().putString("tabs", a.toString()).apply()
    }
}
