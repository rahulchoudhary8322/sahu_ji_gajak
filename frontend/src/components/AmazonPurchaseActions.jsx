import React from 'react';
import { getProductAmazonAction } from '../utils/amazonLink';

/**
 * Reusable Amazon Purchase Action Block
 * Renders:
 * - Prominent "BUY NOW" button (opens product's exact Amazon.in URL in a new tab)
 * - Directly below: "View Product on Amazon ↗" link
 * - Short message: "Payment and delivery handled by Amazon."
 * - When Amazon URL is missing, invalid, disabled, or out of stock:
 *   displays "Currently Unavailable" and disables purchasing.
 */
export default function AmazonPurchaseActions({
  product,
  variant = 'card', // 'card' | 'detail' | 'drawer'
  extraAction = null
}) {
  const { isAvailable, url } = getProductAmazonAction(product);

  const stopClick = (e) => {
    e.stopPropagation();
  };

  if (variant === 'detail') {
    return (
      <div className="amazon-purchase-block amazon-block-detail">
        <div className="amazon-detail-cta-row">
          {isAvailable ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-amazon-buy-now btn-amazon-detail"
              aria-label={`Buy ${product?.name || 'product'} on Amazon`}
            >
              <span>BUY NOW</span>
            </a>
          ) : (
            <button
              type="button"
              className="btn-amazon-buy-now btn-amazon-detail is-unavailable"
              disabled
              aria-disabled="true"
            >
              <span>Currently Unavailable</span>
            </button>
          )}
          {extraAction}
        </div>

        {isAvailable ? (
          <div className="amazon-meta-stack is-detail">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="amazon-view-link"
            >
              View Product on Amazon ↗
            </a>
            <p className="amazon-handled-note">
              Final price, availability and delivery are subject to Amazon.
            </p>
          </div>
        ) : (
          <div className="amazon-meta-stack is-detail">
            <p className="amazon-unavailable-note">
              Currently Unavailable
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`amazon-purchase-block amazon-block-${variant}`}
      onClick={stopClick}
    >
      <div className="amazon-card-cta-row">
        {isAvailable ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-amazon-buy-now"
            title={`Buy ${product?.name || 'product'} on Amazon`}
          >
            <span>BUY NOW</span>
          </a>
        ) : (
          <button
            type="button"
            className="btn-amazon-buy-now is-unavailable"
            disabled
            aria-disabled="true"
          >
            <span>Currently Unavailable</span>
          </button>
        )}
        {extraAction}
      </div>

      {isAvailable ? (
        <div className="amazon-meta-stack">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="amazon-view-link"
          >
            View Product on Amazon ↗
          </a>
          <span className="amazon-handled-note">
            Final price, availability and delivery are subject to Amazon.
          </span>
        </div>
      ) : (
        <div className="amazon-meta-stack">
          <span className="amazon-unavailable-note">
            Currently Unavailable
          </span>
        </div>
      )}
    </div>
  );
}
