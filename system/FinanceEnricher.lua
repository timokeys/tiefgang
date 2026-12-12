-- system/FinanceEnricher.lua
Exporter{version       = 1.05,
         format        = "FinanceEnricher CSV",
         fileExtension = "csv",
         description   = "Export inkl. IDs, Ziel-IBAN, Quell-IBAN und Kontostand"}

local function csvField (str)
  if str == nil then return "" end
  -- Zeilenumbrüche entfernen
  str = string.gsub(str, "\n", " ")
  str = string.gsub(str, "\r", " ")
  -- Semikolons escapen
  if string.find(str, ";") then
    return '"' .. string.gsub(str, '"', '""') .. '"'
  else
    return str
  end
end

function WriteHeader (account, startDate, endDate, transactionCount)
  -- Header Zeile mit allen nötigen Spalten
  assert(io.write("Date;Name;Purpose;Amount;Currency;OtherIBAN;OwnAccount;OwnIBAN;ID;Balance;BalanceDate\n"))
end

function WriteTransactions (account, transactions)
  -- Diese Werte sind für alle Transaktionen in diesem Block gleich
  local ownName = account.name
  local ownIban = account.iban
  -- Kontostand laut MoneyMoney (für den Reiter Vermögen); in jeder Zeile des Kontos gleich
  local balance = account.balance and (string.format("%.2f", account.balance):gsub(",", ".")) or ""
  local balanceDate = account.balanceDate and os.date("%d.%m.%Y", account.balanceDate) or ""
  
  for _,transaction in ipairs(transactions) do
    local dateStr = os.date("%d.%m.%Y", transaction.bookingDate)
    
    -- OtherIBAN (Partner) holen
    local otherIban = transaction.accountNumber
    
    assert(io.write(
        csvField(dateStr) .. ";" ..
        csvField(transaction.name) .. ";" ..
        csvField(transaction.purpose) .. ";" ..
        -- Betrag englisch formatieren (Punkt statt Komma) für Python
        string.format("%.2f", transaction.amount):gsub(",", ".") .. ";" ..
        csvField(transaction.currency) .. ";" ..
        csvField(otherIban) .. ";" ..
        csvField(ownName) .. ";" ..
        csvField(ownIban) .. ";" .. -- Hier kommt die lernfähige eigene IBAN her
        tostring(transaction.id or "") .. ";" ..
        balance .. ";" ..
        balanceDate .. "\n"
    ))
  end
end

function WriteTail (account)
  -- Nichts am Ende zu tun
end