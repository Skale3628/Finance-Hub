# Architecture Decisions

- App appearance is controlled by `AppearanceProvider`, persisted locally, and expressed only through semantic CSS tokens so every route supports light, dark, system, and palette changes consistently.
- Cash-flow reporting aggregates family income records with household expenses; loan and EMI payments remain linked through their existing expense entries to avoid double-counting.