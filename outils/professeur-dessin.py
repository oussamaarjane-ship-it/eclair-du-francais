#!/usr/bin/env python3
"""Dessine Professeur Éclair (media/ui/professeur-*.svg) : un éclair à lunettes, toque et livre, aux couleurs du logo.
À lancer depuis la racine du dépôt : python3 outils/professeur-dessin.py"""
def face(p):
  eyes={'salut':'<circle cx="82" cy="99" r="6"/><circle cx="118" cy="99" r="6"/><g fill="#fff"><circle cx="84.500" cy="96.500" r="2.200"/><circle cx="120.500" cy="96.500" r="2.200"/></g>',
   'pense':'<circle cx="86" cy="95" r="6"/><circle cx="122" cy="95" r="6"/><g fill="#fff"><circle cx="88.500" cy="92.500" r="2.200"/><circle cx="124.500" cy="92.500" r="2.200"/></g>',
   'bravo':'<path d="M74 101q8-11 16 0M110 101q8-11 16 0" fill="none" stroke="#0f2366" stroke-width="5" stroke-linecap="round"/>'}[p]
  mouth={'salut':'<path d="M89 124q11 11 22 0" fill="none" stroke="#0f2366" stroke-width="4.500" stroke-linecap="round"/>',
   'pense':'<path d="M94 126q8 2 14-3" fill="none" stroke="#0f2366" stroke-width="4.500" stroke-linecap="round"/>',
   'bravo':'<path d="M86 121h28q-2 17-14 17t-14-17z" fill="#0f2366"/><path d="M92 133q8-6 16 0-3 5-8 5t-8-5z" fill="#ff7d6b"/>'}[p]
  return eyes,mouth
def svg(p):
  e,m=face(p)
  skin='stroke="#0f2366" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'
  hand=lambda x,y:f'<circle cx="{x}" cy="{y}" r="10" fill="#ffd23f" {skin}/>'
  arm=lambda d:f'<path d="{d}" fill="none" stroke="#0f2366" stroke-width="15" stroke-linecap="round"/><path d="{d}" fill="none" stroke="#ffbf13" stroke-width="6" stroke-linecap="round"/>'
  book=f'<g transform="translate(24 150) rotate(-8)"><path d="M0 4q15-6 27 3 12-9 27-3v31q-15-5-27 4-12-9-27-4z" fill="#258aff" {skin}/><path d="M27 7v32" {skin}/><path d="M7 14q7-2 13 2M7 22q7-2 13 2M34 16q6-4 13-2M34 24q6-4 13-2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>'
  left=arm('M66 146Q50 150 48 160')
  right={'salut':arm('M136 140Q160 134 166 110')+hand(167,103),
   'pense':arm('M136 146Q158 150 146 132')+f'<circle cx="139" cy="128" r="10" fill="#ffd23f" {skin}/>',
   'bravo':arm('M136 138Q160 126 162 98')+f'<circle cx="163" cy="91" r="10" fill="#ffd23f" {skin}/>'}[p]
  extra={'salut':'','pense':'<g fill="#258aff"><circle cx="160" cy="62" r="4"/><circle cx="170" cy="48" r="6"/></g><path d="M176 14q12-3 13 7 0 7-8 9v5" fill="none" stroke="#1d4fe0" stroke-width="5" stroke-linecap="round"/><circle cx="181" cy="43" r="3.200" fill="#1d4fe0"/>',
   'bravo':'<g fill="#ffbf13" stroke="#0f2366" stroke-width="3" stroke-linejoin="round"><path d="m178 40 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z"/><path d="m20 70 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/></g>'}[p]
  # corps en forme d'éclair, visage large
  body='M66 52Q52 54 52 68L57 126Q58 139 71 139L82 139L70 192Q68 203 77 195L143 134Q151 125 140 121L137 120L148 68Q151 53 136 52Z'
  return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 212">
<ellipse cx="92" cy="203" rx="46" ry="6" fill="#0f2366" opacity=".14"/>
{right if p!='pense' else ''}
<path d="{body}" fill="#ffbf13" {skin}/>
<path d="M66 60Q60 61 60 69L64 118" fill="none" stroke="#ffe486" stroke-width="7" stroke-linecap="round"/>
<path d="M84 141l-2 9 27-3 16-13q-20 9-41 7z" fill="#1167e6"/><path d="M101 143l-9 9 8 13 11-10z" fill="#4332c5" stroke="#0f2366" stroke-width="3.500" stroke-linejoin="round"/>
<circle cx="70" cy="117" r="7" fill="#ff9a5c" opacity=".7"/><circle cx="128" cy="118" r="7" fill="#ff9a5c" opacity=".7"/>
<g fill="#fff" stroke="#0f2366" stroke-width="5"><circle cx="82" cy="98" r="16"/><circle cx="118" cy="98" r="16"/></g><path d="M98 97q2-3 4 0M66 95l-10-3M134 95l8-3" fill="none" stroke="#0f2366" stroke-width="5" stroke-linecap="round"/>
<g fill="#0f2366">{e}</g>{m}
<path d="M70 44v14q30 12 60 0V44z" fill="#4332c5" {skin}/><path d="M100 14 40 36l60 21 60-21z" fill="#5b49e0" {skin}/><path d="M100 36l44 7v19" fill="none" stroke="#ffbf13" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M140 60h8l3 14h-14z" fill="#ffbf13" stroke="#0f2366" stroke-width="3" stroke-linejoin="round"/>
{left}{right if p=='pense' else ''}{book}{hand(50,170)}{extra}
</svg>
'''
for p in('salut','pense','bravo'): open(f'media/ui/professeur-{p}.svg','w').write(svg(p))
