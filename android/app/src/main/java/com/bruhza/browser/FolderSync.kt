package com.bruhza.browser

import android.content.Context
import android.net.Uri
import androidx.documentfile.provider.DocumentFile

/**
 * Folder sync: keeps the same encrypted document the server would hold, as one file in a folder the
 * person picks (for example in iCloud Drive or Dropbox). The file name is derived from the account id,
 * so the passphrase never appears in it.
 */
object FolderSync {
    fun io(ctx: Context, tree: Uri, id: String, method: String, body: String?): Pair<Int, String> {
        val dir = DocumentFile.fromTreeUri(ctx, tree) ?: return 500 to ""
        val name = "bruhza-$id.sync"
        val existing = dir.findFile(name)
        if (method == "GET") {
            if (existing == null || !existing.exists()) return 404 to ""
            val text = ctx.contentResolver.openInputStream(existing.uri)?.bufferedReader()?.use { it.readText() } ?: ""
            return 200 to text
        }
        val target = existing ?: dir.createFile("application/octet-stream", name) ?: return 500 to ""
        val out = ctx.contentResolver.openOutputStream(target.uri, "wt") ?: return 500 to ""
        out.use { it.write((body ?: "").toByteArray()) }
        return 200 to ""
    }
}
