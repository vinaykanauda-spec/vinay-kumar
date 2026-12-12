package com.businessmitra.app.utils

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.print.PrintAttributes
import android.print.PrintManager
import android.speech.tts.TextToSpeech
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import com.businessmitra.app.model.*
import java.io.File
import java.text.NumberFormat
import java.util.Locale

fun formatInr(amount: Double): String {
    val fmt = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
    fmt.maximumFractionDigits = if (amount % 1.0 == 0.0) 0 else 2
    return fmt.format(amount)
}

class VoiceAlertEngine(context: Context) {
    private var tts: TextToSpeech? = null
    private var ready = false

    init {
        tts = TextToSpeech(context.applicationContext) { status ->
            ready = status == TextToSpeech.SUCCESS
        }
    }

    fun announcePayment(amount: Double, lang: Language, sound: NotificationSound) {
        if (sound != NotificationSound.NONE) {
            runCatching {
                val tone = ToneGenerator(AudioManager.STREAM_NOTIFICATION, 85)
                val toneType = when (sound) {
                    NotificationSound.CHIME -> ToneGenerator.TONE_PROP_ACK
                    NotificationSound.BELL -> ToneGenerator.TONE_PROP_BEEP2
                    NotificationSound.COIN -> ToneGenerator.TONE_SUP_CONFIRM
                    NotificationSound.NONE -> ToneGenerator.TONE_PROP_ACK
                }
                tone.startTone(toneType, 280)
            }
        }

        if (!ready) return
        val amtStr = if (amount % 1.0 == 0.0) amount.toLong().toString() else "%.2f".format(Locale.US, amount)
        val locale = if (lang == Language.HI) Locale("hi", "IN") else Locale("en", "IN")
        val text = if (lang == Language.HI) {
            "आपके बिजनेस मित्र में $amtStr रुपये का पेमेंट प्राप्त हुआ है।"
        } else {
            "Payment of $amtStr rupees received in your Business Mitra."
        }
        tts?.language = locale
        tts?.setSpeechRate(0.95f)
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "bm_pay_${System.currentTimeMillis()}")
    }

    fun shutdown() {
        tts?.stop()
        tts?.shutdown()
    }
}

object ExportHelper {
    fun shareWhatsAppMessage(context: Context, mobile10: String?, message: String) {
        val cleanDigits = mobile10?.filter { it.isDigit() }?.takeIf { it.length == 10 }
        val target = if (cleanDigits != null) "https://wa.me/91$cleanDigits?text=${Uri.encode(message)}"
        else "https://wa.me/?text=${Uri.encode(message)}"
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(target)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun printHtmlAsPdf(context: Context, jobName: String, htmlBody: String) {
        val webView = WebView(context)
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
                val adapter = webView.createPrintDocumentAdapter(jobName)
                printManager.print(jobName, adapter, PrintAttributes.Builder().build())
            }
        }
        webView.loadDataWithBaseURL(null, htmlBody, "text/html", "UTF-8", null)
    }

    fun exportAndShareFile(context: Context, fileName: String, mimeType: String, content: String) {
        val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
        val outFile = File(exportDir, fileName)
        outFile.writeText(content, Charsets.UTF_8)
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(shareIntent, fileName))
    }

    fun buildInvoiceHtml(shop: UserProfile, sale: Sale): String {
        val rows = sale.items.joinToString("") {
            "<tr><td>${escapeHtml(it.productName)}</td><td style='text-align:center'>${it.qty}</td><td style='text-align:right'>${formatInr(it.total)}</td></tr>"
        }
        return """
            <html><body style="font-family:sans-serif;padding:24px;color:#183153;">
            <h2 style="margin:0;">${escapeHtml(shop.shopName)}</h2>
            <p style="margin:4px 0 16px;color:#64748B;font-size:12px;">${escapeHtml(shop.shopAddress)} · +91 ${shop.mobile}</p>
            <hr/>
            <p><strong>Invoice:</strong> ${escapeHtml(sale.invoiceNumber)} &nbsp;|&nbsp; <strong>Customer:</strong> ${escapeHtml(sale.customerName)}</p>
            <p style="font-size:12px;color:#64748B;">Payment: ${sale.paymentMethod.name} (${sale.paymentStatus.name})</p>
            <table style="width:100%;border-collapse:collapse;margin-top:12px;" border="1" cellpadding="8">
              <tr style="background:#183153;color:#fff;"><th>Item</th><th>Qty</th><th>Amount</th></tr>
              $rows
            </table>
            <p style="text-align:right;margin-top:12px;">Subtotal: ${formatInr(sale.subtotal)}<br/>Discount: -${formatInr(sale.discount)}<br/><strong>Total: ${formatInr(sale.totalAmount)}</strong></p>
            </body></html>
        """.trimIndent()
    }

    fun buildExcelSpreadsheetXml(
        shop: UserProfile,
        accounting: AccountingSummary,
        sales: List<Sale>,
        expenses: List<Expense>,
        products: List<Product>,
        customers: List<Customer>
    ): String {
        fun cell(v: String) = "<Cell><Data ss:Type=\"String\">${escapeHtml(v)}</Data></Cell>"
        fun num(v: Double) = "<Cell><Data ss:Type=\"Number\">$v</Data></Cell>"

        val pnlRows = listOf(
            "Shop" to shop.shopName,
            "Revenue" to accounting.revenue.toString(),
            "COGS" to accounting.cogs.toString(),
            "Gross Profit" to accounting.grossProfit.toString(),
            "Operating Expenses" to accounting.operatingExpenses.toString(),
            "Net Profit" to accounting.netProfit.toString()
        ).joinToString("") { "<Row>${cell(it.first)}${cell(it.second)}</Row>" }

        val salesRows = sales.joinToString("") {
            "<Row>${cell(it.invoiceNumber)}${cell(it.createdAt.take(10))}${cell(it.customerName)}${cell(it.paymentMethod.name)}${num(it.totalAmount)}</Row>"
        }

        val expRows = expenses.joinToString("") {
            "<Row>${cell(it.date)}${cell(it.category)}${num(it.amount)}${cell(it.notes)}</Row>"
        }

        val stockRows = products.joinToString("") {
            "<Row>${cell(it.sku)}${cell(it.name)}${num(it.stock.toDouble())}${num(it.sellingPrice)}</Row>"
        }

        val custRows = customers.joinToString("") {
            "<Row>${cell(it.name)}${cell(it.mobile)}${num(it.totalCredit)}${num(it.totalReceived)}${num(it.balance)}</Row>"
        }

        return """<?xml version="1.0" encoding="UTF-8"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Profit_Loss"><Table><Row>${cell("Metric")}${cell("Value")}</Row>$pnlRows</Table></Worksheet>
  <Worksheet ss:Name="Sales"><Table><Row>${cell("Invoice")}${cell("Date")}${cell("Customer")}${cell("Method")}${cell("Total")}</Row>$salesRows</Table></Worksheet>
  <Worksheet ss:Name="Expenses"><Table><Row>${cell("Date")}${cell("Category")}${cell("Amount")}${cell("Notes")}</Row>$expRows</Table></Worksheet>
  <Worksheet ss:Name="Stock"><Table><Row>${cell("SKU")}${cell("Product")}${cell("Stock")}${cell("Price")}</Row>$stockRows</Table></Worksheet>
  <Worksheet ss:Name="Customer_Dues"><Table><Row>${cell("Name")}${cell("Mobile")}${cell("Credit")}${cell("Received")}${cell("Balance")}</Row>$custRows</Table></Worksheet>
</Workbook>"""
    }

    private fun escapeHtml(raw: String): String = raw
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
}
