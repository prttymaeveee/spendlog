import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm'

const supabaseUrl = 'https://bpzghhpkwafcidrngnvx.supabase.co'
const supabaseKey = 'sb_publishable_BGqQs3td8915z9Z8UYGfFA_GpSMKNj2'

const supabase = createClient(
    supabaseUrl,
    supabaseKey
)

let allExpenses = []
let dailyChartInstance = null
let categoryChartInstance = null
let monthlyChartInstance = null

const ROWS_PER_PAGE = 10
const PAGE_STORAGE_KEY = 'spendlog_current_page'

function getSavedPage() {
    const saved = Number(sessionStorage.getItem(PAGE_STORAGE_KEY))
    return Number.isInteger(saved) && saved >= 1 ? saved : 1
}

function setSavedPage(page) {
    sessionStorage.setItem(PAGE_STORAGE_KEY, String(page))
}

let currentPage = getSavedPage()

const CHART_PALETTE = [
    '#9d84f8',
    '#67d4f2',
    '#f3a8e2',
    '#b8a2ff',
    '#7be0c3',
    '#f7b98b',
    '#8ab4f8',
    '#e49bf0',
    '#a3d9a5',
]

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

function renderReportCharts(dailyTotals, categoryTotals, monthlyTotals) {
    const dailyCanvas = document.getElementById('dailyChart')
    const categoryCanvas = document.getElementById('categoryChart')
    const monthlyCanvas = document.getElementById('monthlyChart')

    if (typeof Chart === 'undefined') return

    const dailyEntries = [...dailyTotals.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    const categoryEntries = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])
    const monthlyEntries = [...monthlyTotals.entries()].sort((a, b) => a[0].localeCompare(b[0]))

    const sharedCartesianOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    label: (ctx) => ` ${formatPeso(ctx.parsed.y ?? 0)}`,
                },
            },
        },
        scales: {
            x: {
                grid: { display: false },
                ticks: { color: '#686670', font: { size: 11 } },
            },
            y: {
                beginAtZero: true,
                grid: { color: '#f1edf7' },
                ticks: {
                    color: '#686670',
                    font: { size: 11 },
                    callback: (val) => formatPeso(val),
                },
            },
        },
    }

    if (dailyCanvas) {
        if (dailyChartInstance) dailyChartInstance.destroy()
        dailyChartInstance = new Chart(dailyCanvas, {
            type: 'bar',
            data: {
                labels: dailyEntries.map(([day]) => day),
                datasets: [
                    {
                        label: 'Daily Total',
                        data: dailyEntries.map(([, total]) => total),
                        backgroundColor: '#9d84f8',
                        hoverBackgroundColor: '#8669f2',
                        borderRadius: 8,
                        maxBarThickness: 32,
                    },
                ],
            },
            options: sharedCartesianOptions,
        })
    }

    if (categoryCanvas) {
        if (categoryChartInstance) categoryChartInstance.destroy()
        categoryChartInstance = new Chart(categoryCanvas, {
            type: 'pie',
            data: {
                labels: categoryEntries.map(([cat]) => cat),
                datasets: [
                    {
                        label: 'Category Total',
                        data: categoryEntries.map(([, total]) => total),
                        backgroundColor: CHART_PALETTE,
                        borderColor: '#ffffff',
                        borderWidth: 2,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            boxWidth: 12,
                            padding: 12,
                            color: '#141416',
                            font: { size: 11 },
                        },
                    },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => ` ${ctx.label}: ${formatPeso(ctx.parsed)}`,
                        },
                    },
                },
            },
        })
    }

    if (monthlyCanvas) {
        if (monthlyChartInstance) monthlyChartInstance.destroy()
        monthlyChartInstance = new Chart(monthlyCanvas, {
            type: 'line',
            data: {
                labels: monthlyEntries.map(([month]) => month),
                datasets: [
                    {
                        label: 'Monthly Total',
                        data: monthlyEntries.map(([, total]) => total),
                        borderColor: '#67d4f2',
                        backgroundColor: 'rgba(103, 212, 242, 0.22)',
                        pointBackgroundColor: '#9d84f8',
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        borderWidth: 3,
                        tension: 0.35,
                        fill: true,
                    },
                ],
            },
            options: sharedCartesianOptions,
        })
    }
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
                amount,
            },
        ])

    if (error) {
        console.log(error)
        alert(error.message)
        return
    }

    document.getElementById('description').value = ''
    document.getElementById('amount').value = ''
    setTodayDate()
    currentPage = 1
    setSavedPage(1)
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

    // Pagination calculation (max 10 rows per page)
    const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE))
    if (currentPage > totalPages) {
        currentPage = totalPages
    }
    if (currentPage < 1) {
        currentPage = 1
    }
    setSavedPage(currentPage)

    const startIndex = (currentPage - 1) * ROWS_PER_PAGE
    const paginatedRows = filtered.slice(startIndex, startIndex + ROWS_PER_PAGE)

    // 1. Main Expense Table (10 rows max per page)
    const expenseTableEl = document.getElementById('expenseTable')
    if (expenseTableEl) {
        expenseTableEl.innerHTML = paginatedRows.length
            ? paginatedRows.map((expense) => `
                <tr>
                    <td>${escapeHtml(expense.date)}</td>
                    <td>${escapeHtml(expense.description)}</td>
                    <td>${escapeHtml(expense.category)}</td>
                    <td class="num">${formatPeso(expense.amount)}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="4" class="empty">No expenses found.</td></tr>`
    }

    // Update pagination text & buttons (#pageInfo, #prevPage, #nextPage)
    const pageInfoEl = document.getElementById('pageInfo')
    const prevBtn = document.getElementById('prevPage')
    const nextBtn = document.getElementById('nextPage')

    if (pageInfoEl) {
        pageInfoEl.textContent = `Page ${currentPage} of ${totalPages}`
    }
    if (prevBtn) {
        prevBtn.disabled = currentPage <= 1
    }
    if (nextBtn) {
        nextBtn.disabled = currentPage >= totalPages
    }

    // Aggregate Category, Daily, and Monthly totals from ALL filtered expenses
    const categoryTotals = new Map()
    const dailyTotals = new Map()
    const monthlyTotals = new Map()
    let grandTotal = 0

    for (const expense of filtered) {
        const amt = Number(expense.amount) || 0
        const cat = String(expense.category || '').trim() || 'Other'
        const day = String(expense.date || '')
        const month = day.slice(0, 7)

        grandTotal += amt
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt)
        if (day) {
            dailyTotals.set(day, (dailyTotals.get(day) || 0) + amt)
        }
        if (month) {
            monthlyTotals.set(month, (monthlyTotals.get(month) || 0) + amt)
        }
    }

    // 2. Category Report Table (if present)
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

    // 3. Daily Report Table (if present)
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

    // 4. Monthly Report Table (if present)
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

    // 5. Render Bar, Pie, and Line Charts
    renderReportCharts(dailyTotals, categoryTotals, monthlyTotals)

    // Filtered total display
    const filteredTotalEl = document.getElementById('filteredTotal')
    if (filteredTotalEl) {
        filteredTotalEl.textContent = formatPeso(grandTotal)
    }
}

function bindPaginationAndFilters() {
    document.getElementById('prevPage')?.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--
            setSavedPage(currentPage)
            window.renderReportsAndTable()
        }
    })

    document.getElementById('nextPage')?.addEventListener('click', () => {
        currentPage++
        setSavedPage(currentPage)
        window.renderReportsAndTable()
    })

    document.getElementById('startDate')?.addEventListener('change', () => {
        currentPage = 1
        setSavedPage(1)
        window.renderReportsAndTable()
    })

    document.getElementById('endDate')?.addEventListener('change', () => {
        currentPage = 1
        setSavedPage(1)
        window.renderReportsAndTable()
    })
}

window.resetDateFilter = function () {
    const startEl = document.getElementById('startDate')
    const endEl = document.getElementById('endDate')
    if (startEl) startEl.value = ''
    if (endEl) endEl.value = ''
    currentPage = 1
    setSavedPage(1)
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

bindPaginationAndFilters()
setTodayDate()
loadExpenses()