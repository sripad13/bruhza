package com.bruhza.browser

import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/** Bruhza AI: talks to the Anthropic Messages API with the user's own key. */
object Ai {
    private val pool = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    fun ask(key: String, model: String, system: String, messages: JSONArray, done: (text: String?, error: String?) -> Unit) {
        pool.execute {
            try {
                val c = URL("https://api.anthropic.com/v1/messages").openConnection() as HttpURLConnection
                c.requestMethod = "POST"
                c.doOutput = true
                c.connectTimeout = 15_000
                c.readTimeout = 90_000
                c.setRequestProperty("content-type", "application/json")
                c.setRequestProperty("x-api-key", key)
                c.setRequestProperty("anthropic-version", "2023-06-01")
                val body = JSONObject().put("model", model).put("max_tokens", 1200).put("system", system).put("messages", messages)
                c.outputStream.use { it.write(body.toString().toByteArray()) }
                val code = c.responseCode
                val stream = if (code in 200..299) c.inputStream else c.errorStream
                val json = JSONObject(stream.bufferedReader().use { it.readText() })
                if (code !in 200..299) {
                    val msg = json.optJSONObject("error")?.optString("message") ?: "Request failed ($code)"
                    main.post { done(null, msg) }
                    return@execute
                }
                val parts = json.getJSONArray("content")
                val sb = StringBuilder()
                for (i in 0 until parts.length()) {
                    val o = parts.getJSONObject(i)
                    if (o.optString("type") == "text") sb.append(o.getString("text"))
                }
                main.post { done(sb.toString(), null) }
            } catch (e: Exception) {
                main.post { done(null, "Could not reach the AI service: ${e.message}") }
            }
        }
    }
}
