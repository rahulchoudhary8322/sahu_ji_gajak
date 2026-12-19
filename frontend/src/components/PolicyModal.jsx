import React from 'react';
import '../styles/PolicyModal.css';

/**
 * Royal Information & Policy Modal
 * Supports FAQs, Shipping Info, Returns & Refunds, and Heritage Story.
 */
export default function PolicyModal({ type, onClose, contact = {} }) {
  if (!type) return null;

  const businessName = contact.business_name || 'Sahu Ji Gajak';
  const email = contact.email || 'sahujigajakbhandar123@gmail.com';
  const mobile = contact.mobile || '+91 9783935353';
  const whatsapp = contact.whatsapp || mobile;
  const address = contact.address || 'Jaipur, Rajasthan - 302001';
  const openingHours = contact.opening_hours || '';
  const mapsUrl = contact.google_maps_url || '';

  const contactItems = [
    {
      q: 'Customer Care Mobile',
      a: openingHours ? `${mobile} (${openingHours})` : mobile,
      href: `tel:${mobile.replace(/[^+\d]/g, '')}`
    },
    whatsapp
      ? {
          q: 'WhatsApp Support',
          a: whatsapp,
          href: `https://wa.me/${whatsapp.replace(/\D/g, '')}`
        }
      : null,
    {
      q: 'Official Email Support',
      a: email,
      href: `mailto:${email}`
    },
    address
      ? {
          q: `${businessName} Address`,
          a: mapsUrl ? `${address} (Open in Google Maps ↗)` : address,
          href: mapsUrl || undefined
        }
      : null
  ].filter(Boolean);

  const contentMap = {
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle: 'Everything you need to know about our royal sweets',
      items: [
        {
          q: 'How fresh is Sahu Ji Gajak upon delivery?',
          a: 'Every batch of our gajak is handcrafted daily using traditional methods and packed in airtight royal sealed containers to guarantee peak crispness and freshness.'
        },
        {
          q: 'What is the shelf life of your Gajak and Rewari?',
          a: 'Our dry fruit and sesame gajak has a shelf life of up to 4 months when stored in a cool, dry place away from direct sunlight.'
        },
        {
          q: 'Do you use pure desi ghee?',
          a: 'Yes, absolutely. We use 100% pure A2 cow desi ghee and supreme organic jaggery without any artificial additives or preservatives.'
        },
        {
          q: 'How do I purchase Sahu Ji Gajak products?',
          a: 'Click BUY NOW or View Product on Amazon on any product to open its official Amazon.in listing. Payment, shipping, and delivery are handled directly by Amazon.'
        }
      ]
    },
    shipping: {
      title: 'Shipping & Delivery via Amazon',
      subtitle: 'Fulfilment, shipping charges & tracking handled by Amazon.in',
      items: [
        {
          q: 'Delivery Timelines & Shipping Charges',
          a: 'Delivery dates, shipping speed, and applicable delivery charges are determined and displayed directly on Amazon.in for your pin code.'
        },
        {
          q: 'Order Tracking',
          a: 'Once placed on Amazon.in, live shipment tracking is available inside your Amazon Orders section.'
        }
      ]
    },
    returns: {
      title: 'Returns & Refunds via Amazon',
      subtitle: 'Handled under Amazon.in order policies',
      items: [
        {
          q: 'Returns, Replacements & Refunds',
          a: 'All order support, replacement requests, and refunds for purchases made through our Amazon product links are processed directly through Amazon.in in accordance with Amazon’s applicable policy.'
        }
      ]
    },
    about: {
      title: 'A Legacy of Jaipur Heritage',
      subtitle: 'Centuries of royal confectionery mastery',
      items: [
        {
          q: 'Our Royal Origins',
          a: 'Founded in the historic lanes of Jaipur, Sahu Ji Gajak has been serving royal families and connoisseurs of authentic Indian sweets since generations.'
        },
        {
          q: 'Artisanal Handcrafting',
          a: 'Unlike mass-produced sweets, every layer of our gajak is beaten with wooden mallets over 100 times to create the unmistakable crisp, melt-in-the-mouth texture.'
        },
        {
          q: 'Only the Purest Ingredients',
          a: 'We hand-select winter-harvest sesame from Rajasthan, organic dark jaggery from sugarcane mills, and pure churned desi ghee.'
        }
      ]
    },
    contact: {
      title: `Contact ${businessName}`,
      subtitle: 'Direct store contact details',
      items: contactItems
    },
    checkout: {
      title: 'Checkout & Payments via Amazon',
      subtitle: 'All purchases are completed securely on Amazon.in',
      items: [
        {
          q: 'Payment & Checkout',
          a: 'All payment methods, final pricing, availability, and order placement are handled securely on Amazon.in.'
        }
      ]
    }
  };

  const current = contentMap[type] || contentMap.faqs;

  return (
    <div className="policy-modal-overlay" onClick={onClose}>
      <div className="policy-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="policy-modal-header">
          <div className="policy-title-box">
            <span className="policy-badge">✦ Royal Information</span>
            <h3 className="policy-modal-title">{current.title}</h3>
            <p className="policy-modal-subtitle">{current.subtitle}</p>
          </div>
          <button className="policy-modal-close-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="policy-modal-body">
          {current.items.map((item, idx) => (
            <div key={idx} className="policy-item-box">
              <h4 className="policy-q">
                <span className="q-sparkle">✦</span>
                {item.q}
              </h4>
              {item.href ? (
                <p className="policy-a">
                  <a
                    href={item.href}
                    target={item.href.startsWith('http') ? '_blank' : undefined}
                    rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                    style={{ textDecoration: 'underline', color: 'inherit' }}
                  >
                    {item.a}
                  </a>
                </p>
              ) : (
                <p className="policy-a">{item.a}</p>
              )}
            </div>
          ))}
        </div>

        <div className="policy-modal-footer">
          <p className="policy-footer-note">
            Need urgent assistance? Call <strong>{mobile}</strong> or email <strong>{email}</strong>
          </p>
          <button className="policy-close-action-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
