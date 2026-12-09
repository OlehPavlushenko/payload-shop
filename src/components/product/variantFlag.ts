// A tiny script for the storefront's <head> (app/(app)/layout.tsx): on a product page whose address names a variant
// (?variant= / ?option=) it marks html[data-pv] before the first paint, and globals.css hides the product block with
// its place kept. The cached HTML shows the default variant; ./ProductParams clears the mark once the chosen one is
// rendered (8 s fallback). Plain module (no 'use client') so the server layout can inline the string.

export const VARIANT_FLAG_SCRIPT = `(function(){try{if(location.pathname.indexOf('/products/')===0&&/[?&](variant|option)=/.test(location.search)){var d=document.documentElement;d.setAttribute('data-pv','');setTimeout(function(){d.removeAttribute('data-pv')},8000)}}catch(e){}})()`
