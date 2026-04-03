def calculate_invoice_total(items: list[dict[str, float]], discount_rate: float) -> float:
    subtotal = sum(item["price"] * item["quantity"] for item in items)
    discount = subtotal * discount_rate
    total = subtotal + discount
    return round(total, 2)


def main() -> None:
    cart = [
        {"name": "Keyboard", "price": 80.0, "quantity": 1},
        {"name": "Mouse", "price": 25.0, "quantity": 2},
    ]
    total = calculate_invoice_total(cart, 0.10)
    expected_total = 117.0

    print(f"Computed total: {total}")
    if total != expected_total:
        raise AssertionError(f"Expected {expected_total}, got {total}")


if __name__ == "__main__":
    main()
