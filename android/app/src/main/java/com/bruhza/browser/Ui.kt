package com.bruhza.browser

import android.app.Dialog
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.text.InputType
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

// Small helpers for building Bruhza's sheets and screens in code.

fun Context.dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

fun Context.label(text: CharSequence, size: Float = 14f, color: Int = getColor(R.color.text), bold: Boolean = false): TextView =
    TextView(this).apply {
        this.text = text
        textSize = size
        setTextColor(color)
        if (bold) setTypeface(typeface, Typeface.BOLD)
    }

fun Context.vbox(pad: Int = 0): LinearLayout = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL
    setPadding(pad, pad, pad, pad)
}

fun Context.hbox(): LinearLayout = LinearLayout(this).apply {
    orientation = LinearLayout.HORIZONTAL
    gravity = Gravity.CENTER_VERTICAL
}

fun lp(w: Int = ViewGroup.LayoutParams.MATCH_PARENT, h: Int = ViewGroup.LayoutParams.WRAP_CONTENT, weight: Float = 0f, top: Int = 0) =
    LinearLayout.LayoutParams(w, h, weight).apply { topMargin = top }

/** Adds [child] to this layout with a top gap. */
fun LinearLayout.add(child: View, gap: Int = 0, params: LinearLayout.LayoutParams? = null): View {
    val p = params ?: lp()
    p.topMargin = gap
    addView(child, p)
    return child
}

fun Context.button(text: String, primary: Boolean = false, onClick: () -> Unit): TextView = TextView(this).apply {
    this.text = text
    textSize = 14f
    gravity = Gravity.CENTER
    minHeight = dp(46)
    setPadding(dp(16), 0, dp(16), 0)
    setTypeface(typeface, Typeface.BOLD)
    setTextColor(getColor(if (primary) R.color.ink else R.color.text))
    setBackgroundResource(if (primary) R.drawable.bg_lime else R.drawable.bg_chip)
    isClickable = true
    isFocusable = true
    contentDescription = text
    setOnClickListener { onClick() }
}

fun Context.chip(text: String, on: Boolean = false, onClick: () -> Unit): TextView = TextView(this).apply {
    this.text = text
    textSize = 13f
    gravity = Gravity.CENTER
    minHeight = dp(40)
    setPadding(dp(14), 0, dp(14), 0)
    setTextColor(getColor(if (on) R.color.lime else R.color.text))
    setBackgroundResource(if (on) R.drawable.bg_chip_on else R.drawable.bg_chip)
    isClickable = true
    setOnClickListener { onClick() }
}

fun Context.field(hint: String, value: String = "", password: Boolean = false, number: Boolean = false): EditText = EditText(this).apply {
    this.hint = hint
    setText(value)
    textSize = 15f
    setSingleLine()
    setTextColor(getColor(R.color.text))
    setHintTextColor(getColor(R.color.muted))
    setBackgroundResource(R.drawable.bg_field)
    setPadding(dp(14), 0, dp(14), 0)
    minHeight = dp(48)
    inputType = when {
        password -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        number -> InputType.TYPE_CLASS_NUMBER
        else -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
    }
}

/** A row with a title and an on/off switch. */
fun Context.switchRow(parent: LinearLayout, title: String, checked: Boolean, onChange: (Switch, Boolean) -> Unit): Switch {
    val row = hbox()
    row.minimumHeight = dp(52)
    row.addView(label(title, 15f).apply { maxLines = 2; ellipsize = TextUtils.TruncateAt.END }, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    val sw = Switch(this).apply {
        isChecked = checked
        contentDescription = title
        thumbTintList = ColorStateList(arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()), intArrayOf(getColor(R.color.lime), getColor(R.color.muted)))
        trackTintList = ColorStateList(arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()), intArrayOf(getColor(R.color.lime_soft), getColor(R.color.line)))
        setOnCheckedChangeListener { b, on -> onChange(b as Switch, on) }
    }
    row.addView(sw)
    parent.addView(row, lp())
    return sw
}

/** Pads a view by the system bar insets so it never sits under the status or navigation bar. */
fun View.padForSystemBars(extra: Int = 0) {
    ViewCompat.setOnApplyWindowInsetsListener(this) { v, insets ->
        val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
        v.setPadding(b.left + extra, b.top + extra, b.right + extra, b.bottom + extra)
        insets
    }
}

/** A bottom sheet dialog holding [content]. */
fun Context.sheet(content: View): Dialog {
    val d = Dialog(this, R.style.Bruhza_Sheet)
    val scroll = ScrollView(this).apply {
        setBackgroundResource(R.drawable.bg_sheet)
        isFillViewport = true
        addView(content)
    }
    val handle = View(this).apply { setBackgroundColor(getColor(R.color.line)) }
    val wrap = vbox().apply {
        setBackgroundResource(R.drawable.bg_sheet)
        gravity = Gravity.CENTER_HORIZONTAL
        addView(handle, LinearLayout.LayoutParams(dp(40), dp(4)).apply { topMargin = dp(10) })
        addView(scroll, lp())
    }
    wrap.padForSystemBars()
    d.setContentView(wrap)
    d.window?.apply {
        setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT)
        setGravity(Gravity.BOTTOM)
        setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
    }
    d.setCanceledOnTouchOutside(true)
    return d
}
