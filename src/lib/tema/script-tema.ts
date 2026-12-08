import { APARENCIAS, APARENCIA_PADRAO, CHAVE_APARENCIA, CHAVE_TEMA, TEMAS, TEMA_PADRAO } from "./tema";

/**
 * Script inline executado no <head> antes da primeira pintura:
 * aplica data-tema / data-modo no <html> para não "piscar" o tema errado.
 * Ordem: localStorage → cookie → padrão.
 */
export const SCRIPT_TEMA = `(function(){try{
var T=${JSON.stringify(TEMAS)},A=${JSON.stringify(APARENCIAS)};
function c(n){var m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?decodeURIComponent(m[1]):null}
function l(n){try{return localStorage.getItem(n)}catch(e){return null}}
var h=document.documentElement;var p=h.getAttribute('data-fonte')==='perfil';
var t=p?h.getAttribute('data-tema'):l(${JSON.stringify(CHAVE_TEMA)})||c(${JSON.stringify(CHAVE_TEMA)});
var a=p?h.getAttribute('data-aparencia'):l(${JSON.stringify(CHAVE_APARENCIA)})||c(${JSON.stringify(CHAVE_APARENCIA)});
if(T.indexOf(t)<0)t=${JSON.stringify(TEMA_PADRAO)};
if(A.indexOf(a)<0)a=${JSON.stringify(APARENCIA_PADRAO)};
var m=a==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro'):a;
h.setAttribute('data-tema',t);h.setAttribute('data-modo',m);
}catch(e){}})();`;
