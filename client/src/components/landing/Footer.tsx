"use client";

import Link from "next/link";
import Image from "next/image";
import { Mail, MapPin, MessageCircle } from "lucide-react";
import { GithubIcon, InstagramIcon, LinkedinIcon } from "./BrandIcons";
import { motion } from "framer-motion";
import { useDictionary, useLocale } from "@/i18n/provider";
import { localePath } from "@/i18n/config";
import { FALLBACK_CONTACT, safeHttpUrl, whatsappHref } from "@/lib/public-content";
import type { SiteSettings } from "@dfd/shared";

interface FooterProps {
    /** Public settings are optional: a failed fetch must fall back safely. */
    settings?: SiteSettings | null;
}

export function Footer({ settings }: FooterProps) {
    const dict = useDictionary();
    const locale = useLocale();
    const home = localePath(locale, '/');

    const whatsapp =
        whatsappHref(settings?.whatsappNumber) ||
        whatsappHref(FALLBACK_CONTACT.whatsappNumber)!;
    const email = settings?.emailContact?.trim() || FALLBACK_CONTACT.email;
    const address = settings?.officeAddress?.trim() || FALLBACK_CONTACT.address;
    const instagram = safeHttpUrl(settings?.instagramLink);
    const linkedin = safeHttpUrl(FALLBACK_CONTACT.linkedinLink);
    const github = safeHttpUrl('https://github.com/davinakmalyasha');

    return (
        <footer className="bg-white pt-24 pb-12">
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="mx-auto w-[90%] max-w-[1440px]"
            >
                <div className="grid grid-cols-1 md:grid-cols-4 gap-12 md:gap-8 mb-24 pr-0 md:pr-12">

                    {/* Logo / Brand Info */}
                    <div className="col-span-1">
                        <Link href={home} className="flex items-center gap-3 mb-6 group">
                            <div className="relative w-8 h-8 overflow-hidden rounded-[8px] border border-zinc-200 shadow-sm group-hover:scale-105 transition-transform">
                                <Image
                                    src="/logo-opt.webp"
                                    alt="DFD Agency Logo"
                                    fill
                                    className="object-cover"
                                    sizes="32px"
                                    priority
                                    unoptimized
                                />
                            </div>
                            <span className="font-extrabold text-xl tracking-tight text-zinc-950">DFD AGENCY</span>
                        </Link>
                        <p className="text-sm text-zinc-500 max-w-xs leading-relaxed">
                            {dict.footer.tagline}
                        </p>
                        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-zinc-500">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
                            <span>{address}</span>
                        </p>
                    </div>

                    {/* Links - Services */}
                    <div className="flex flex-col gap-4">
                        <h4 className="text-[10px] font-bold tracking-widest uppercase text-zinc-500 mb-2">{dict.footer.servicesTitle}</h4>
                        {dict.footer.services.map((service) => (
                            <a key={service} href={`${home}#services`} className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{service}</a>
                        ))}
                        <Link href={localePath(locale, '/client/login')} className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{dict.footer.clientSignIn}</Link>
                        <Link href={localePath(locale, '/start')} className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{dict.footer.getStarted}</Link>
                    </div>

                    {/* Links - Legal */}
                    <div className="flex flex-col gap-4">
                        <h4 className="text-[10px] font-bold tracking-widest uppercase text-zinc-500 mb-2">{dict.footer.legalTitle}</h4>
                        <Link href={localePath(locale, '/privacy')} className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{dict.footer.privacy}</Link>
                        <Link href={localePath(locale, '/terms')} className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{dict.footer.terms}</Link>
                        <Link href="#" className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{dict.footer.cookiePolicy}</Link>
                        <Link href="#" className="text-sm text-zinc-600 hover:text-zinc-950 transition-colors">{dict.footer.accessibility}</Link>
                    </div>

                    {/* Links - Connect */}
                    <div className="flex flex-col gap-4">
                        <h4 className="text-[10px] font-bold tracking-widest uppercase text-zinc-500 mb-2">{dict.footer.connectTitle}</h4>
                        <div className="flex gap-4 mb-2">
                            {instagram && (
                                <a
                                    href={instagram}
                                    aria-label="Instagram"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-zinc-500 hover:text-zinc-950 transition-colors"
                                >
                                    <InstagramIcon className="w-5 h-5" />
                                </a>
                            )}
                            {linkedin && (
                                <a
                                    href={linkedin}
                                    aria-label="LinkedIn Profile"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-zinc-500 hover:text-zinc-950 transition-colors"
                                >
                                    <LinkedinIcon className="w-5 h-5" />
                                </a>
                            )}
                            {github && (
                                <a
                                    href={github}
                                    aria-label="GitHub Profile"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-zinc-500 hover:text-zinc-950 transition-colors"
                                >
                                    <GithubIcon className="w-5 h-5" />
                                </a>
                            )}
                        </div>
                        <a
                            href={whatsapp}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-950 transition-colors"
                        >
                            <MessageCircle className="h-4 w-4" aria-hidden />
                            {dict.footer.whatsapp}
                        </a>
                        <a
                            href={`mailto:${email}`}
                            className="inline-flex items-center gap-2 break-all text-sm text-zinc-600 hover:text-zinc-950 transition-colors"
                        >
                            <Mail className="h-4 w-4 shrink-0" aria-hidden />
                            {email}
                        </a>
                        <p className="mt-2 text-[10px] text-zinc-500 uppercase tracking-widest leading-relaxed">
                            {dict.footer.newsletter}
                        </p>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="flex flex-col md:flex-row items-center justify-between pt-8 border-t border-zinc-200/50">
                    <p className="text-xs text-zinc-500">
                        &copy; {new Date().getFullYear()} DFD Agency. {dict.footer.copyright}
                    </p>
                    <p className="text-[10px] tracking-widest uppercase font-bold text-zinc-300 mt-4 md:mt-0">
                        {dict.footer.madeBy}
                    </p>
                </div>
            </motion.div>
        </footer>
    );
}
