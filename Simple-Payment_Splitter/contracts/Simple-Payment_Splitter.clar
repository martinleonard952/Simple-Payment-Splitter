;; Simple Payment Splitter Contract
;; Allows splitting payments among multiple recipients based on shares

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-invalid-recipient (err u101))
(define-constant err-invalid-shares (err u102))
(define-constant err-already-exists (err u103))
(define-constant err-not-found (err u104))
(define-constant err-insufficient-amount (err u105))
(define-constant err-transfer-failed (err u106))

;; Data Variables
(define-data-var total-shares uint u0)

;; Data Maps
(define-map recipients principal uint)
(define-map recipient-withdrawn principal uint)

;; Read-only functions

(define-read-only (get-recipient-shares (recipient principal))
  (default-to u0 (map-get? recipients recipient))
)

(define-read-only (get-total-shares)
  (var-get total-shares)
)

(define-read-only (get-withdrawn-amount (recipient principal))
  (default-to u0 (map-get? recipient-withdrawn recipient))
)

(define-read-only (get-contract-balance)
  (stx-get-balance (as-contract tx-sender))
)

(define-read-only (calculate-recipient-amount (recipient principal) (total-amount uint))
  (let
    (
      (shares (get-recipient-shares recipient))
      (total (var-get total-shares))
    )
    (if (is-eq total u0)
      u0
      (/ (* total-amount shares) total)
    )
  )
)

;; Public functions

(define-public (add-recipient (recipient principal) (shares uint))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> shares u0) err-invalid-shares)
    (asserts! (is-none (map-get? recipients recipient)) err-already-exists)
    
    (map-set recipients recipient shares)
    (var-set total-shares (+ (var-get total-shares) shares))
    (ok true)
  )
)

(define-public (update-recipient-shares (recipient principal) (new-shares uint))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> new-shares u0) err-invalid-shares)
    
    (let
      (
        (old-shares (unwrap! (map-get? recipients recipient) err-not-found))
      )
      (map-set recipients recipient new-shares)
      (var-set total-shares (- (+ (var-get total-shares) new-shares) old-shares))
      (ok true)
    )
  )
)

(define-public (remove-recipient (recipient principal))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    
    (let
      (
        (shares (unwrap! (map-get? recipients recipient) err-not-found))
      )
      (map-delete recipients recipient)
      (var-set total-shares (- (var-get total-shares) shares))
      (ok true)
    )
  )
)

(define-public (split-payment)
  (let
    (
      (balance (stx-get-balance (as-contract tx-sender)))
    )
    (asserts! (> balance u0) err-insufficient-amount)
    (ok balance)
  )
)

(define-public (withdraw)
  (let
    (
      (shares (unwrap! (map-get? recipients tx-sender) err-invalid-recipient))
      (total (var-get total-shares))
      (balance (stx-get-balance (as-contract tx-sender)))
      (recipient-amount (/ (* balance shares) total))
    )
    (asserts! (> recipient-amount u0) err-insufficient-amount)
    (unwrap! (as-contract (stx-transfer? recipient-amount tx-sender tx-sender)) err-transfer-failed)
    (map-set recipient-withdrawn 
      tx-sender 
      (+ (default-to u0 (map-get? recipient-withdrawn tx-sender)) recipient-amount)
    )
    (ok recipient-amount)
  )
)

(define-public (deposit (amount uint))
  (begin
    (asserts! (> amount u0) err-insufficient-amount)
    (stx-transfer? amount tx-sender (as-contract tx-sender))
  )
)

;; Initialize contract with default setup (optional)
(begin
  (var-set total-shares u0)
)