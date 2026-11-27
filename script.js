import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm'

const supabaseUrl = 'https://bpzghhpkwafcidrngnvx.supabase.co'
const supabaseKey = 'sb_publishable_BGqQs3td8915z9Z8UYGfFA_GpSMKNj2'

const supabase = createClient(
    supabaseUrl,
    supabaseKey
)

let allExpenses = []

function formatPeso(value) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(Number(value) || 0)
}

function escapeHtml(str) {
    return String(str ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
}

function setTodayDate() {
    const dateInput = document.getElementById('date')
    if (!dateInput) return

    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')

    dateInput.value = `${year}-${month}-${day}`
}

window.addExpense = async function () {
    const date = document.getElementById('date').value
    const description = document.getElementById('description').value.trim()
    const category = document.getElementById('category').value.trim()
    const rawAmount = document.getElementById('amount').value
    const amount = Number(rawAmount)

    if (!date || !description || !category || !rawAmount || Number.isNaN(amount) || amount <= 0) {
        alert('Please fill in all fields with a valid amount greater than 0.')
        return
    }

    const { error } = await supabase
        .from('expenses')
        .insert([
            {
                date,
                description,
                category,
                amount
            }
        ])

    if (error) {
        console.log(error)
        alert(error.message)
        return
    }

    document.getElementById('description').value = ''
    document.getElementById('amount').value = ''
    setTodayDate()
    await loadExpenses()
}

window.renderReportsAndTable = function () {
    const startDate = document.getElementById('startDate')?.value || ''
    const endDate = document.getElementById('endDate')?.value || ''

    // Inclusive date-range filter
    const filtered = allExpenses.filter((expense) => {
        if (startDate && expense.date < startDate) return false
        if (endDate && expense.date > endDate) return false
        return true
    })

    // 1. Main Expense Table
    const expenseTableEl = document.getElementById('expenseTable')
    if (expenseTableEl) {
        expenseTableEl.innerHTML = filtered.length
            ? filtered.map((expense) => `
                <tr>
                    <td>${escapeHtml(expense.date)}</td>
                    <td>${escapeHtml(expense.description)}</td>
                    <td>${escapeHtml(expense.category)}</td>
                    <td>${formatPeso(expense.amount)}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="4">No expenses found.</td></tr>`
    }

    // Aggregate Category, Daily, and Monthly totals from filtered expenses
    const categoryTotals = new Map()
    const dailyTotals = new Map()
    const monthlyTotals = new Map()
    let grandTotal = 0

    for (const expense of filtered) {
        const amt = Number(expense.amount) || 0
        const cat = String(expense.category || '').trim()
        const day = String(expense.date || '')
        const month = day.slice(0, 7) // YYYY-MM

        grandTotal += amt
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt)
        dailyTotals.set(day, (dailyTotals.get(day) || 0) + amt)
        if (month) {
            monthlyTotals.set(month, (monthlyTotals.get(month) || 0) + amt)
        }
    }

    // 2. Category Report
    const categoryBody = document.getElementById('categoryReportBody')
    if (categoryBody) {
        const rows = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])
        categoryBody.innerHTML = rows.length
            ? rows.map(([cat, total]) => `
                <tr>
                    <td>${escapeHtml(cat)}</td>
                    <td>${formatPeso(total)}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="2">No data</td></tr>`
    }

    // 3. Daily Report
    const dailyBody = document.getElementById('dailyReportBody')
    if (dailyBody) {
        const rows = [...dailyTotals.entries()].sort((a, b) => b[0].localeCompare(a[0]))
        dailyBody.innerHTML = rows.length
            ? rows.map(([day, total]) => `
                <tr>
                    <td>${escapeHtml(day)}</td>
                    <td>${formatPeso(total)}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="2">No data</td></tr>`
    }

    // 4. Monthly Report
    const monthlyBody = document.getElementById('monthlyReportBody')
    if (monthlyBody) {
        const rows = [...monthlyTotals.entries()].sort((a, b) => b[0].localeCompare(a[0]))
        monthlyBody.innerHTML = rows.length
            ? rows.map(([month, total]) => `
                <tr>
                    <td>${escapeHtml(month)}</td>
                    <td>${formatPeso(total)}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="2">No data</td></tr>`
    }

    // Optional filtered total display
    const filteredTotalEl = document.getElementById('filteredTotal')
    if (filteredTotalEl) {
        filteredTotalEl.textContent = formatPeso(grandTotal)
    }
}

window.resetDateFilter = function () {
    const startEl = document.getElementById('startDate')
    const endEl = document.getElementById('endDate')
    if (startEl) startEl.value = ''
    if (endEl) endEl.value = ''
    window.renderReportsAndTable()
}

async function loadExpenses() {
    const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .order('date', { ascending: false })

    console.log(data)
    console.log(error)

    if (error) {
        alert(error.message)
        return
    }

    allExpenses = (data || []).map((expense) => ({
        ...expense,
        amount: Number(expense.amount),
    }))

    window.renderReportsAndTable()
}

setTodayDate()
loadExpenses()