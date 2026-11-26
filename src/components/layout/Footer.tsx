import { Link } from 'react-router-dom';
import {
  Mail,
  Phone,
  MapPin,
  Facebook,
  Twitter,
  Instagram,
  Youtube,
  Globe,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getSettings } from '../../lib/settings';
import { supabase } from '../../lib/supabase';

export function Footer() {
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState<any>(null);
  const [siteNav, setSiteNav] = useState<any>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const [data, navigationResult] = await Promise.all([
        getSettings(),
        supabase
          .from('site_navigation')
          .select('*')
          .eq('id', 1)
          .maybeSingle(),
      ]);          

      if (!mounted) return;

      setSettings(data);

      if (!navigationResult.error && navigationResult.data) {
        setSiteNav(navigationResult.data);
      }
    }

    load();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        load();
      }
    };

    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mounted = false;
      window.removeEventListener('focus', load);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  if (!settings) return null;
  if (siteNav?.footer_enabled === false) return null;

  const storeName = siteNav?.brand_name || settings.store_name;
  const footerDescription =
    siteNav?.footer_description || settings.footer_description;
  const footerAddress = siteNav?.footer_address || settings.address;
  const footerPhone = siteNav?.footer_phone || settings.phone_1;
  const footerEmail = siteNav?.footer_email || settings.store_email;
  const facebookUrl = siteNav?.facebook_url || settings.footer_facebook;
  const instagramUrl = siteNav?.instagram_url || settings.footer_instagram;
  const twitterUrl = siteNav?.twitter_url || settings.footer_twitter;
  const youtubeUrl = siteNav?.youtube_url || settings.footer_youtube;
  const copyright =
    siteNav?.footer_copyright ||
    `© ${currentYear} ${storeName}. All rights reserved.`;
  const developerText =
    'Designed & Developed by Debarchan Upadhaya. Need a website for your business';
  const developerPhone = siteNav?.footer_developer_phone || '+91 9395392986';
  const developerEmail =
    siteNav?.footer_developer_email || 'debarchan2000005@gmail.com';
  const developerUrl =
    siteNav?.footer_developer_url ||
    'https://portfolio-three-xi-1u6mrxdtmp.vercel.app/';

  return (
    <footer className="bg-gray-900 text-gray-300">
      {/* Main Footer */}
      <div className="container-custom py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Company */}
          <div>
            <Link to="/" className="flex items-center gap-2">
              {siteNav?.brand_logo_url && (
                <img
                  src={siteNav.brand_logo_url}
                  alt={`${storeName} logo`}
                  className="w-10 h-10 object-contain rounded-lg"
                />
              )}
              <span className="text-xl font-bold text-white">
                {storeName}
              </span>
            </Link>

            <p className="mt-4 text-sm text-gray-400 leading-relaxed">
              {footerDescription}
            </p>

            <div className="flex gap-4 mt-6">
              {facebookUrl && (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-gray-800 rounded-lg hover:bg-primary-600"
                >
                  <Facebook className="w-5 h-5" />
                </a>
              )}

              {twitterUrl && (
                <a
                  href={twitterUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-gray-800 rounded-lg hover:bg-primary-600"
                >
                  <Twitter className="w-5 h-5" />
                </a>
              )}

              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-gray-800 rounded-lg hover:bg-primary-600"
                >
                  <Instagram className="w-5 h-5" />
                </a>
              )}

              {youtubeUrl && (
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 bg-gray-800 rounded-lg hover:bg-primary-600"
                >
                  <Youtube className="w-5 h-5" />
                </a>
              )}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-semibold mb-4">Quick Links</h3>
            <ul className="space-y-3">
              {(siteNav?.footer_quick_links || []).filter((link: any) => link.enabled !== false).map((link: any) => (
                <li key={link.id}>
                  <Link to={link.path} className="hover:text-white transition">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer */}
          <div>
            <h3 className="text-white font-semibold mb-4">
              Customer Service
            </h3>
            <ul className="space-y-3">
              {(siteNav?.footer_service_links || []).filter((link: any) => link.enabled !== false).map((link: any) => (
                <li key={link.id}>
                  <Link to={link.path} className="hover:text-white transition">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-semibold mb-4">Contact Us</h3>
            <ul className="space-y-4">
              <li className="flex gap-3">
                <MapPin className="w-5 h-5 text-primary-400 mt-1" />
                <span>{footerAddress}</span>
              </li>
              <li className="flex gap-3">
                <Phone className="w-5 h-5 text-primary-400" />
                <a href={`tel:${footerPhone}`}>{footerPhone}</a>
              </li>
              <li className="flex gap-3">
                <Mail className="w-5 h-5 text-primary-400" />
                <a href={`mailto:${footerEmail}`}>{footerEmail}</a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom */}
      <div className="border-t border-gray-800">
        <div className="container-custom py-6">
          <div className="text-center space-y-2">
            <p>{copyright}</p>
            <div className="text-gray-500 space-y-2">
              <p>{developerText}</p>

              <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                <span>Call or email at -</span>
                <a
                  href={`tel:${developerPhone.replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-1.5 hover:text-white transition"
                  aria-label={`Call ${developerPhone}`}
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  {developerPhone}
                </a>
                <a
                  href={`mailto:${developerEmail}`}
                  className="inline-flex items-center gap-1.5 hover:text-white transition"
                  aria-label={`Email ${developerEmail}`}
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  {developerEmail}
                </a>
                <a
                  href={developerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition"
                  aria-label="Visit developer portfolio"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  Visit Developer's Portfolio
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
