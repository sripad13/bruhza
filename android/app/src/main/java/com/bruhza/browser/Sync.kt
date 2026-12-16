package com.bruhza.browser

import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Bruhza Sync: end-to-end encrypted, same format as the Mac app.
 * blob = base64(iv[12] | AES-256-GCM ciphertext | tag[16]); key = PBKDF2-SHA256(passphrase, "bruhza-sync-v1", 100000);
 * account id = sha256hex("bruhza-id:" + passphrase). The server only sees the id and ciphertext.
 */
object Sync {
    class Result(val remote: JSONObject, val inbox: List<JSONObject>)

    /** Reads or writes the encrypted sync document kept in a folder, instead of on the server. */
    fun interface FolderIo {
        fun call(id: String, method: String, body: String?): Pair<Int, String>
    }

    private var cachedPass: String? = null
    private var cachedKey: ByteArray? = null

    @Synchronized
    private fun keyFor(pass: String): ByteArray {
        if (pass == cachedPass) cachedKey?.let { return it }
        val f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val k = f.generateSecret(PBEKeySpec(pass.toCharArray(), "bruhza-sync-v1".toByteArray(), 100_000, 256)).encoded
        cachedPass = pass; cachedKey = k
        return k
    }

    private fun idFor(pass: String) =
        MessageDigest.getInstance("SHA-256").digest(("bruhza-id:$pass").toByteArray()).joinToString("") { "%02x".format(it) }

    private fun encrypt(key: ByteArray, text: String): String {
        val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
        return Base64.encodeToString(iv + c.doFinal(text.toByteArray()), Base64.NO_WRAP)
    }

    private fun decrypt(key: ByteArray, b64: String): String {
        val b = Base64.decode(b64.trim(), Base64.DEFAULT)
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, b, 0, 12))
        return String(c.doFinal(b, 12, b.size - 12))
    }

    private fun http(url: String, method: String, body: String? = null): Pair<Int, String> {
        val c = URL(url).openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = 15_000
        c.readTimeout = 30_000
        if (body != null) {
            c.doOutput = true
            c.setRequestProperty("content-type", "text/plain")
            c.outputStream.use { it.write(body.toByteArray()) }
        }
        val code = c.responseCode
        val text = try { (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: "" } catch (_: Exception) { "" }
        return code to text
    }

    /** One sync round. Blocking: call from a background thread. */
    fun round(
        server: String, pass: String, deviceId: String, device: JSONObject,
        passwords: JSONArray, collections: JSONObject, outbox: JSONArray,
        folder: FolderIo? = null
    ): Result {
        val key = keyFor(pass)
        val url = server.trimEnd('/') + "/v1/" + idFor(pass)
        val id = idFor(pass)
        val io: (String, String?) -> Pair<Int, String> = { method, body ->
            if (folder != null) folder.call(id, method, body) else http(url, method, body)
        }
        var remote = JSONObject().put("v", 1).put("devices", JSONObject()).put("passwords", JSONArray())
            .put("collections", JSONObject()).put("sent", JSONArray())
        val (code, text) = io("GET", null)
        if (code == 200) {
            val r = try { JSONObject(decrypt(key, text)) } catch (_: Exception) { throw Exception("Wrong sync passphrase for this account.") }
            for (k in r.keys()) remote.put(k, r.get(k))
        } else if (code != 404) throw Exception("Sync server error ($code)")

        val now = System.currentTimeMillis()
        val devices = remote.optJSONObject("devices") ?: JSONObject()
        devices.put(deviceId, device.put("seen", now))
        remote.put("devices", devices)

        // passwords: newest change per site + username
        val pw = LinkedHashMap<String, JSONObject>()
        val rp = remote.optJSONArray("passwords") ?: JSONArray()
        for (i in 0 until rp.length()) rp.getJSONObject(i).let { pw[it.optString("origin") + "\n" + it.optString("username")] = it }
        for (i in 0 until passwords.length()) {
            val l = passwords.getJSONObject(i)
            val k = l.optString("origin") + "\n" + l.optString("username")
            val r = pw[k]
            if (r == null || l.optLong("updated") > r.optLong("updated")) pw[k] = l
        }
        remote.put("passwords", JSONArray(pw.values))

        // collections: newest version of each wins
        val rc = remote.optJSONObject("collections") ?: JSONObject()
        for (name in collections.keys()) {
            val l = collections.getJSONObject(name)
            val r = rc.optJSONObject(name)
            if (r == null || l.optLong("updated") > r.optLong("updated")) rc.put(name, l)
        }
        remote.put("collections", rc)

        // sent tabs (Handoff)
        val inbox = mutableListOf<JSONObject>()
        val kept = JSONArray()
        val sent = remote.optJSONArray("sent") ?: JSONArray()
        for (i in 0 until sent.length()) {
            val s = sent.getJSONObject(i)
            if (now - s.optLong("ts") > 7L * 86_400_000) continue
            val to = s.optString("to")
            val got = s.optJSONArray("got") ?: JSONArray()
            val already = (0 until got.length()).any { got.getString(it) == deviceId }
            if (s.optString("from") != deviceId && (to == deviceId || to == "all") && !already) {
                inbox += s
                if (to == deviceId) continue
                s.put("got", got.put(deviceId))
            }
            kept.put(s)
        }
        for (i in 0 until outbox.length()) kept.put(outbox.getJSONObject(i))
        remote.put("sent", kept)

        val (putCode, _) = io("PUT", encrypt(key, remote.toString()))
        if (putCode !in 200..299) throw Exception("Sync server error ($putCode)")
        return Result(remote, inbox)
    }
}
