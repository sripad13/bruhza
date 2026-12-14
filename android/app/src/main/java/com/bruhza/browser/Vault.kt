package com.bruhza.browser

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

data class Credential(
    val id: String, val origin: String, val username: String,
    var password: String, var updated: Long, var deleted: Boolean = false
) {
    fun toJson(): JSONObject = JSONObject().put("id", id).put("origin", origin).put("username", username)
        .put("password", password).put("updated", updated).put("deleted", deleted)

    companion object {
        fun from(o: JSONObject) = Credential(
            o.optString("id").ifEmpty { UUID.randomUUID().toString() }, o.getString("origin"), o.optString("username"),
            o.optString("password"), o.optLong("updated"), o.optBoolean("deleted")
        )
    }
}

/** Bruhza Passwords (Safari Keychain-style). Encrypted with a key that never leaves the Android Keystore. */
class Vault(ctx: Context) {
    private val file = File(ctx.filesDir, "passwords.vault")
    val items = mutableListOf<Credential>()
    val never = mutableSetOf<String>()

    init { load() }

    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getEntry(ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        g.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return g.generateKey()
    }

    private fun load() {
        if (!file.exists()) return
        try {
            val b = file.readBytes()
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, b, 0, 12))
            val o = JSONObject(String(c.doFinal(b, 12, b.size - 12)))
            val a = o.optJSONArray("items") ?: JSONArray()
            for (i in 0 until a.length()) items += Credential.from(a.getJSONObject(i))
            val n = o.optJSONArray("never") ?: JSONArray()
            for (i in 0 until n.length()) never += n.getString(i)
        } catch (_: Exception) { /* unreadable vault: start empty */ }
    }

    fun save() {
        val a = JSONArray(); items.forEach { a.put(it.toJson()) }
        val n = JSONArray(); never.forEach { n.put(it) }
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, key())
        val ct = c.doFinal(JSONObject().put("items", a).put("never", n).toString().toByteArray())
        file.writeBytes(c.iv + ct)
    }

    fun live() = items.filter { !it.deleted }
    fun forOrigin(origin: String) = live().filter { it.origin == origin }.sortedByDescending { it.updated }
    fun has(origin: String, user: String, pw: String) = live().any { it.origin == origin && it.username == user && it.password == pw }

    fun upsert(origin: String, user: String, pw: String) {
        val now = System.currentTimeMillis()
        val found = items.firstOrNull { it.origin == origin && it.username == user }
        if (found != null) { found.password = pw; found.updated = now; found.deleted = false }
        else items += Credential(UUID.randomUUID().toString(), origin, user, pw, now)
        save()
    }

    fun remove(id: String) {
        items.firstOrNull { it.id == id }?.let { it.deleted = true; it.password = ""; it.updated = System.currentTimeMillis() }
        save()
    }

    /** Merge from sync: the newest change per site + username wins, deletions included. */
    fun merge(remote: JSONArray) {
        val map = LinkedHashMap<String, Credential>()
        items.forEach { map[it.origin + "\n" + it.username] = it }
        for (i in 0 until remote.length()) {
            val r = Credential.from(remote.getJSONObject(i))
            val k = r.origin + "\n" + r.username
            val l = map[k]
            if (l == null || r.updated > l.updated) map[k] = r
        }
        items.clear(); items.addAll(map.values)
        save()
    }

    fun toJson(): JSONArray = JSONArray().also { a -> items.forEach { a.put(it.toJson()) } }

    companion object {
        private const val ALIAS = "bruhza-vault"
        fun generate(len: Int = 20): String {
            val sets = listOf("abcdefghijkmnopqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "-_.!?@#")
            val all = sets.joinToString("")
            val rnd = SecureRandom()
            val chars = sets.map { it[rnd.nextInt(it.length)] }.toMutableList()
            while (chars.size < len) chars += all[rnd.nextInt(all.length)]
            chars.shuffle(rnd)
            return chars.joinToString("")
        }
    }
}
