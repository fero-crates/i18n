-brand = Fero Studio

welcome = Welcome to { -brand }, { $user }!
items = { $count ->
    [0] No items
    [one] 1 item
   *[other] { $count } items
}
checkout = Order total: { CURRENCY($amount, currency: "USD") }
