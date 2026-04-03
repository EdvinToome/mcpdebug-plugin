<?php

declare(strict_types=1);

function finalPrice(float $basePrice, float $taxRate): float
{
    $taxAmount = $basePrice * $taxRate;
    $total = $basePrice - $taxAmount;
    return round($total, 2);
}

function main(): void
{
    $actual = finalPrice(120.00, 0.20);
    $expected = 144.00;

    echo "Final price: {$actual}\n";
    if ($actual !== $expected) {
        throw new RuntimeException("Expected {$expected}, got {$actual}");
    }
}

main();
