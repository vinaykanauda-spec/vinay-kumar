package com.businessmitra.app

import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.*
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AccountingAndValidationTest {

    @Test
    fun normalizeMobile_handlesIndianPrefixAndInvalidNumbers() {
        assertEquals("9876543210", BusinessCalculator.normalizeMobile("9876543210"))
        assertEquals("9876543210", BusinessCalculator.normalizeMobile("+91 98765-43210"))
        assertEquals("", BusinessCalculator.normalizeMobile("12345"))
        assertEquals("", BusinessCalculator.normalizeMobile("abcdefghij"))
    }

    @Test
    fun computeAccounting_distinguishesRevenueCogsExpensesAndNetProfit() {
        val products = listOf(
            Product("p1", "u1", "Rice 5kg", "SKU-1", "Grocery", 200.0, 260.0, 10, 3, "bag", "2026-01-01", "2026-01-01")
        )
        val sales = listOf(
            Sale(
                id = "s1",
                userId = "u1",
                invoiceNumber = "BM-1001",
                customerName = "Ramesh",
                items = listOf(SaleItem("p1", "Rice 5kg", 2, 200.0, 260.0, 520.0, 400.0)),
                subtotal = 520.0,
                discount = 20.0,
                totalAmount = 500.0,
                cogsAmount = 400.0,
                paymentMethod = PaymentMethod.CASH,
                paymentStatus = PaymentStatus.VERIFIED,
                createdAt = "2026-01-02T10:00:00Z"
            )
        )
        val expenses = listOf(
            Expense("e1", "u1", "Electricity", 60.0, "Shop bill", "2026-01-02", "2026-01-02", "2026-01-02")
        )
        val customers = listOf(
            Customer("c1", "u1", "Suresh", "9999988888", "Market", 500.0, 150.0, 350.0, null, "2026-01-01", "2026-01-01")
        )
        val suppliers = listOf(
            Supplier("sup1", "u1", "Agro Distributors", "8888877777", "Mandi", 1000.0, 400.0, 600.0, "2026-01-01", "2026-01-01")
        )

        val summary = BusinessCalculator.computeAccounting(sales, expenses, products, customers, suppliers)
        assertEquals(500.0, summary.revenue, 0.01)
        assertEquals(400.0, summary.cogs, 0.01)
        assertEquals(100.0, summary.grossProfit, 0.01)
        assertEquals(60.0, summary.operatingExpenses, 0.01)
        assertEquals(40.0, summary.netProfit, 0.01)
        assertEquals(2000.0, summary.stockCostValuation, 0.01)
        assertEquals(2600.0, summary.stockRetailValuation, 0.01)
        assertEquals(350.0, summary.customerOutstanding, 0.01)
        assertEquals(600.0, summary.supplierOutstanding, 0.01)
    }

    @Test
    fun bilingualStrings_provideHindiAndEnglishCopy() {
        val en = stringsFor(Language.EN)
        val hi = stringsFor(Language.HI)
        assertEquals("Business Mitra", en.appName)
        assertEquals("बिजनेस मित्र", hi.appName)
        assertTrue(hi.tagline.contains("कारोबार"))
    }
}
