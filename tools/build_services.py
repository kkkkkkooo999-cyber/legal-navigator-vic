#!/usr/bin/env python3
"""Build data/services.json + data/services.js from tools/services-base.json (phones/addresses verified 3 Dec 2026)
overlaid with per-service facts read from each official page (see sources.md) and OSM-geocoded coordinates.
Every fact here was read on the service's own official page on 3 Dec 2026 (Asia/Kuala_Lumpur); `src` gives the page.
"""
import json,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
base={s['id']:s for s in json.load(open(ROOT/'tools/services-base.json'))['services']}
meta=json.load(open(ROOT/'tools/services-base.json'))
geo=json.load(open(ROOT/'data-src/geocode-results.json'))
VERIFIED='2026-12-03'
H=lambda days,o,c:{"d":days,"o":o,"c":c}
WK=[1,2,3,4,5]
# categories: family crime housing work money gov migration injury older wills unsure
VLA_CATS=['family','crime','housing','migration']
VLA_NO=['n_wills','n_injury','n_business','n_consumer','n_employment','n_fencing','n_landlord','n_visa_biz']
VLA_ELIG=[{'k':'e_vla'}]
VLA_URL='https://www.legalaid.vic.gov.au/who-eligible-help'
def vla(i,phones=None):
    return {'cats':VLA_CATS,'catsMaybe':[],'scopeNo':VLA_NO,'elig':VLA_ELIG,'access':'call','accessNote':'a_vla_office','hours':[H(WK,'08:00','18:00')],
            'hoursNote':'h_vla_office','wait':None,'interp':True,'nrs':True,'scopeUrl':VLA_URL,
            'badges':['free','interp','means_for_lawyer'],'expect':['x_best_call_early','x_appt_office'],'duty':True}
F={}
for i in base:
    if i.startswith('vla-'): F[i]=vla(i)
F['vla-melbourne']['hours']=[H(WK,'08:00','18:00')]
# --- community legal centres ---
F['imcl-north-melbourne']={'cats':['family','crime','housing','money'],'catsMaybe':[],'scopeNo':['n_work','n_migration','n_injury','n_wills','n_gov','n_consumer'],
 'elig':[{'k':'e_free_cant_afford'}],'access':'call','hours':[H(WK,'09:00','17:00')],'interp':None,'scopeUrl':'https://imcl.org.au/our-services/casework-guidelines',
 'badges':['free'],'expect':['x_conflict']}
F['imcl-kensington']=dict(F['imcl-north-melbourne'])
F['fls-fitzroy']={'cats':['money','housing','family','crime','work'],'catsMaybe':[],'scopeNo':['n_wills','n_business','n_workcover','n_child_protection'],
 'elig':[{'k':'e_free_cant_afford'}],'access':'form','accessUrl':'https://www.fls.org.au/intake-form','accessNote':'a_form_or_call',
 'hours':[H(WK,'09:00','13:00'),H(WK,'14:00','16:30')],'hoursNote':'h_fls','wait':{'k':'w_up_to','v':'dur_2_weeks'},'interp':True,'auslan':True,
 'scopeUrl':'https://www.fls.org.au/intake-form','badges':['free','interp','night','online_form'],'expect':['x_conflict','x_appt_only'],'night':'6pm–9pm Mon–Fri (appointment only)'}
F['nclc-broadmeadows']={'cats':['family','money','crime','housing','work'],'catsMaybe':['migration'],'scopeNo':['n_business','n_conveyancing','n_neighbours','n_personal_injury','n_wills'],
 'elig':[{'k':'e_lga','v':['Hume','Merri-bek','Mitchell']},{'k':'e_priority'}],'lgas':['Hume','Merri-bek','Mitchell'],'lgaMode':'must','access':'call','hours':[H(WK,'09:00','17:00')],
 'interp':True,'scopeUrl':'https://www.northernclc.org.au/getting-legal-help','badges':['free','interp','duty_court'],'expect':['x_conflict','x_45min','x_phone_video_person'],
 'dutyNote':'d_fv_broadmeadows'}
F['nclc-wallan']=dict(F['nclc-broadmeadows']); F['nclc-wallan']['badges']=['free','interp']; F['nclc-wallan'].pop('dutyNote',None)
pclc={'cats':['family','crime','money','housing','migration','older'],'catsMaybe':[],'scopeNo':[],
 'elig':[{'k':'e_free_disadvantage'}],'access':'call','wait':None,'interp':True,'nrs':True,'scopeUrl':'https://pclc.org.au/services/','badges':['free','interp','night','duty_court'],'expect':['x_appt_only']}
F['pclc-frankston']=dict(pclc,hours=[H(WK,'09:00','17:00')])
F['pclc-bentleigh']=dict(pclc,hours=[H([1,2,3,4],'09:30','16:30')])
F['pclc-cranbourne']=dict(pclc,hours=[H(WK,'09:00','17:00')])
F['pclc-rosebud']=dict(pclc,hours=[H([1,3,4],'09:00','17:00')])
F['smls-springvale']={'cats':[],'catsMaybe':['family','crime','money','housing'],'scopeNo':[],'elig':[{'k':'e_lga_prefer','v':['Greater Dandenong','Casey','Cardinia']}],'lgas':['Greater Dandenong','Casey','Cardinia'],'lgaMode':'prefer',
 'access':'call','hours':None,'wait':{'k':'w_book_ahead','v':'dur_2_weeks'},'interp':None,'scopeUrl':'https://www.smls.org.au/contact-us/','badges':['free','quick_exit_site'],
 'expect':['x_book_two_weeks','x_phone_video_person'],'bestTimes':[{'d':1,'t':'09:30'},{'d':3,'t':'14:00'},{'d':4,'t':'14:00'}],'scopeUnverified':True}
F['smls-narre-warren']=dict(F['smls-springvale'])
F['southside-stkilda']={'cats':['housing','money','family','crime'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_lga','v':['Port Phillip','Stonnington','Bayside (Vic.)']},{'k':'e_referral_only'}],'lgas':['Port Phillip','Stonnington','Bayside (Vic.)'],'lgaMode':'must',
 'access':'referral','accessNote':'a_referral_vla','viaPhone':'1300792387','interp':True,'nrs':True,'scopeUrl':'https://southsidejustice.org.au/get-help/','badges':['free','interp','nrs','referral_only'],'expect':['x_referral_first'],'noDirectCall':True}
F['barwon-belmont']={'cats':['family','crime'],'catsMaybe':['money','housing'],'scopeNo':[],'elig':[{'k':'e_region','v':'Greater Geelong, Bellarine, Surf Coast, Colac Otway'}],'lgas':['Greater Geelong','Surf Coast','Colac Otway','Queenscliffe'],'lgaMode':'prefer',
 'access':'call','hours':[H(WK,'09:00','17:00')],'interp':None,'scopeUrl':'https://www.barwoncommunitylegal.org.au/','badges':['free','online_form'],'expect':['x_appt_only'],'scopeUnverified':True}
F['allied-ballarat']={'cats':['family','housing'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_region','v':'Central Highlands and Wimmera (live, work or study there)'}],'access':'call_or_form','accessUrl':'https://www.alliedjustice.org.au/what-we-do','hours':[H(WK,'09:00','17:00')],
 'wait':{'k':'w_reply','v':'dur_2_business_days'},'scopeUrl':'https://www.alliedjustice.org.au/what-we-do','badges':['free','online_form'],'expect':['x_reply_2days']}
F['allied-horsham']=dict(F['allied-ballarat'])
arc={'cats':['family','crime','money'],'catsMaybe':['housing'],'scopeNo':[],'elig':[{'k':'e_region','v':'central and northern Victoria'},{'k':'e_priority_low_income'}],'access':'call_or_form','accessUrl':'https://arcjustice.org.au/legal-help/',
 'hours':[H(WK,'09:00','16:00')],'scopeUrl':'https://arcjustice.org.au/legal-help/','badges':['free','online_form'],'expect':['x_face_or_phone']}
F['lcclc-bendigo']=dict(arc); F['gvclc-shepparton']=dict(arc)
F['housing-justice-bendigo']={'cats':['housing'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_lga','v':['Greater Bendigo','Loddon','Campaspe','Central Goldfields','Mount Alexander','Macedon Ranges']}],'lgas':['Greater Bendigo','Loddon','Campaspe','Central Goldfields','Mount Alexander','Macedon Ranges'],'lgaMode':'must',
 'access':'call','hours':[H(WK,'09:00','16:00')],'interp':True,'scopeUrl':'https://arcjustice.org.au/get-help/housing-help/','badges':['free','interp'],'expect':['x_vcat_help']}
F['gcls-morwell']={'cats':['family','crime','money','housing','work','injury','older'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_free_cant_afford'}],'access':'call_or_form','accessUrl':'https://www.gcls.org.au/request-an-appointment/','hours':None,'interp':True,
 'scopeUrl':'https://www.gcls.org.au/services/free-legal-advice/','badges':['free','interp','online_form'],'expect':['x_appt_only']}
F['gcls-morwell'].update({'lgas':['Latrobe (Vic.)','Wellington','Baw Baw','South Gippsland','East Gippsland','Bass Coast'],'lgaMode':'must','elig':[{'k':'e_region','v':'Gippsland (they say: all areas of Gippsland)'},{'k':'e_free_cant_afford'}]})
F['hrcls-wodonga']={'cats':['family','money','housing','crime','gov'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_region','v':'North East Victoria and the Southern Riverina (NSW)'},{'k':'e_priority'}],'access':'form','accessUrl':'https://hrcls.org.au/contact-us/','accessNote':'a_form_or_call',
 'hours':[H(WK,'09:00','17:00')],'wait':{'k':'w_reply','v':'dur_1_2_days'},'scopeUrl':'https://hrcls.org.au/contact-us/','badges':['free','online_form','cross_border'],'expect':['x_conflict','x_reply_2days']}
F['communityplus-st-albans']={'cats':['family','crime','money','housing','injury'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_lga','v':['Brimbank','Melton','Moorabool']}],'lgas':['Brimbank','Melton','Moorabool'],'lgaMode':'must','access':'call_or_form','accessUrl':'https://www.comm-unityplus.org.au/home/legal-services/legal-services-enquiry/',
 'hours':[H(WK,'09:00','17:00')],'wait':{'k':'w_about','v':'dur_1_week'},'interp':True,'scopeUrl':'https://www.comm-unityplus.org.au/home/legal-services/contact-legal/','badges':['free','interp','online_form'],'expect':['x_phone_or_person','x_wait']}
F['mvls-ascot-vale']={'cats':['family','crime','money','work','housing','injury','migration','wills'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_lga','v':['Moonee Valley']}],'lgas':['Moonee Valley'],'lgaMode':'must','catchSuburbs':['Aberfeldie','Airport West','Ascot Vale','Avondale Heights','Essendon','Essendon North','Essendon West','Flemington','Keilor East','Moonee Ponds','Niddrie','Strathmore','Strathmore Heights','Travancore'],'catchUrl':'https://www.vic.gov.au/know-your-council-moonee-valley-city-council','access':'call','hours':[H(WK,'09:30','16:30')],'interp':True,'wheelchair':True,'night':'Mondays from 6:30pm (call to book)',
 'scopeUrl':'https://mvls.org.au/legal-advice/','badges':['free','interp','wheelchair','night'],'expect':['x_conflict']}

wj={'cats':['housing','money'],'catsMaybe':['work','family'],'scopeNo':[],'elig':[{'k':'e_lga','v':['Maribyrnong','Brimbank','Wyndham','Hobsons Bay','Melton']},{'k':'e_priority'}],'lgas':['Maribyrnong','Brimbank','Wyndham','Hobsons Bay','Melton'],'lgaMode':'must','access':'call','hours':[H(WK,'09:00','13:00'),H(WK,'14:00','17:00')],'hoursNote':'h_westjustice_phone','interp':None,'scopeUrl':'https://www.westjustice.org.au/get-help','badges':['free'],'expect':['x_appt_only']}
F['westjustice-sunshine']=dict(wj)
F['westjustice-werribee']=dict(wj)
F['wcc-epping']={'cats':[],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_lga','v':['Whittlesea']}],'lgas':['Whittlesea'],'lgaMode':'prefer','access':'call','hours':[H(WK,'09:00','17:00')],'scopeUrl':'https://www.whittleseacommunityconnections.org.au/','badges':['free'],'expect':[],'scopeUnverified':True,'unsureOnly':True}
F['youthlaw-carlton']={'cats':['crime','family','housing','money'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_under25'}],'audience':'under25','access':'call','hours':[H(WK,'09:00','16:30')],'interp':None,'scopeUrl':'https://youthlaw.org.au/get-help','badges':['free','young'],'expect':[]}
# --- statewide specialists ---
F['vals-preston']={'cats':['crime','family'],'catsMaybe':['housing','money','gov'],'scopeNo':[],'elig':[{'k':'e_aboriginal'},{'k':'e_means_test'}],'audience':'aboriginal','access':'call','scopeUrl':'https://www.vals.org.au/legal-client-services/eligibility/','badges':['free','aboriginal'],'expect':['x_aboriginality'],'statewide':True}
F['djirra-abbotsford']={'cats':['family'],'catsMaybe':['crime','money'],'scopeNo':[],'elig':[{'k':'e_aboriginal_women'}],'audience':'aboriginal_women','access':'call','hours':[H(WK,'09:00','17:00')],'scopeUrl':'https://djirra.org.au/whatwedo/individual-support-services/','badges':['free','aboriginal'],'expect':[]}
F['refugee-legal-melbourne']={'cats':['migration'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_refugee'}],'access':'call','hours':[H([3,5],'10:00','14:00')],'hoursNote':'h_advice_line','scopeUrl':'https://refugeelegal.org.au/contact/','badges':['free'],'expect':[]}
F['wlsv-statewide']={'cats':['family','crime'],'catsMaybe':['money'],'scopeNo':[],'elig':[{'k':'e_women_nb'}],'audience':'women_nb','access':'form','accessUrl':'https://www.womenslegal.org.au/get-help','closedUntil':'2027-01-04','scopeUrl':'https://www.womenslegal.org.au/problems-we-help-with','badges':['free','interp','nrs','quick_exit_site'],'interp':True,'nrs':True,'expect':[]}
F['jobwatch-statewide']={'cats':['work'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_workers'}],'access':'call','hours':[H([1,2,4,5],'09:00','17:00'),H([3],'09:00','20:30')],'interp':True,'scopeUrl':'https://jobwatch.org.au/what-we-do/telephone-information-service/','badges':['free','interp','info_only','after_hours'],'expect':['x_info_not_advice'],'phoneNote':True}
F['ssrv-statewide']={'cats':['gov','money'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_vic_resident'},{'k':'e_priority'}],'access':'call','hours':[H([1,2,3,4],'09:00','16:00')],'interp':True,'nrs':True,'scopeUrl':'https://www.ssrv.org.au/eligibility-guidelines/','badges':['free','interp','nrs'],'expect':['x_no_advice_first_call']}
F['seniors-rights-statewide']={'cats':['older'],'catsMaybe':['family','money'],'scopeNo':[],'elig':[{'k':'e_60plus'}],'audience':'60plus','access':'call_or_form','accessUrl':'https://seniorsrights.org.au/get-help/','hours':None,'interp':True,'nrs':True,'scopeUrl':'https://seniorsrights.org.au/get-help/','badges':['free','interp','nrs','quick_exit_site'],'expect':[]}
F['tenants-victoria']={'cats':['housing'],'catsMaybe':[],'scopeNo':[],'elig':[{'k':'e_priority'}],'access':'call','hours':[H([1,2,3,4,5],'09:30','12:30'),H([1,3,4,5],'14:30','16:30'),H([2],'14:30','18:30')],'scopeUrl':'https://tenantsvic.org.au/eligibility/','badges':['free','after_hours'],'expect':['x_tenantsvic'],'wait':{'k':'w_more_than','v':'dur_30_minutes'}}
F['justice-connect-statewide']={'cats':['housing','money','work','older'],'catsMaybe':[],'scopeNo':['n_building_disputes_apply'],'elig':[{'k':'e_apply_online'}],'access':'form','accessUrl':'https://justiceconnect.org.au/help/','scopeUrl':'https://justiceconnect.org.au/help/','badges':['free','online_form'],'expect':['x_apply_online']}
ORG={'vla':'Victoria Legal Aid','imcl':'Inner Melbourne Community Legal'}
def hav(a,b,c,d):
    R=6371;p=math.pi/180;x=math.sin((c-a)*p/2)**2+math.cos(a*p)*math.cos(c*p)*math.sin((d-b)*p/2)**2
    return 2*R*math.asin(math.sqrt(x))
out=[];report=[]
for sid,s in base.items():
    if sid=='communityplus-keilor':
        s=dict(s,id='communityplus-st-albans',name='commUnity+ Legal — St Albans',address='30 East Esplanade',suburb='St Albans',postcode='3021',
           phones=[{'label':'Legal (St Albans)','number':'(03) 8592 9077','tel':'0385929077'},{'label':'commUnity+ main number','number':'1800 266 675','tel':'1800266675'}],notes='The official contact page lists (03) 8592 9077 for the St Albans legal office (30 East Esplanade, St Albans VIC 3021; Monday to Friday 9am to 5pm; outreach clinic in Melton) and 1800 266 675 as the commUnity+ main number. They help people who live, work or study in Brimbank, Melton or Bacchus Marsh. Phone lines can be busy. They may call back from a private number.',url='https://www.comm-unityplus.org.au/home/legal-services/contact-legal/',
           sourceUrl='https://www.comm-unityplus.org.au/home/legal-services/contact-legal/',hours=None)
        report.append('FIX commUnity+: Keilor Downs address was the POSTAL address; official legal office is 30 East Esplanade, St Albans 3021; phone (03) 8592 9077.')
        sid='communityplus-st-albans'
    f=F[sid]
    n=dict(s)
    if sid=='allied-ballarat': n['address']='5 Chancery Lane'; n['postcode']='3350'; report.append('FIX Allied Justice Ballarat: address 5 Chancery Lane (official site); old record said 40 Camp Street.')
    if sid=='hrcls-wodonga': n['postcode']='3690'; n['phones']=[{'label':'Office','number':'(02) 6055 8090','tel':'0260558090'}]; n['notes']='A generalist, place-based, cross-border community legal centre for north-east Victoria and the southern Riverina of New South Wales. Street address: Level 1, 9 Stanley Street, Wodonga VIC 3690 (the Upper Murray Family Care and hrcls.org.au contact pages). Phone (02) 6055 8090.'; report.append('FIX HRCLS Wodonga: postcode 3689 (PO box code) -> 3690 (street address).')
    if sid=='wlsv-statewide': report.append('FLAG WLSV: official site says closed to new legal-help applications until Mon 4 Jan 2027.')
    if sid=='southside-stkilda': report.append('FIX Southside Justice: no direct enquiries; referral from a support worker or via VLA 1300 792 387 only.')
    if sid=='djirra-abbotsford': n['audience']='Aboriginal women, their children and gender-diverse people (not men)'; report.append('FIX Djirra audience: services are for Aboriginal women/children/gender-diverse people, not all Aboriginal people.')
    g=geo.get(sid)
    if s.get('address') and g:
        d=hav(s['lat'],s['lng'],g['lat'],g['lng']) if s.get('lat') else None
        n['lat']=round(g['lat'],5);n['lng']=round(g['lng'],5);n['coordQuality']='street'
        n['coordSource']='OpenStreetMap Nominatim geocode of the official street address (checked 2026-12-03)'
        if d is not None and d>1.0: report.append(f'GEO {sid}: old suburb-centroid pin was {d:.1f} km from the street address')
    elif s.get('lat'):
        n['coordQuality']='suburb'; n['coordSource']='middle of the suburb/postcode (GeoNames, CC BY 4.0); no street geocode'
    for k in ('cats','catsMaybe','scopeNo','elig','access','accessUrl','accessNote','hours','hoursNote','wait','interp','nrs','auslan','wheelchair','night','scopeUrl','badges','expect','duty','dutyNote','lgas','lgaMode','closedUntil','addressConflict','scopeUnverified','unsureOnly','noDirectCall','viaPhone','audience','bestTimes','phoneNote','statewide','catchSuburbs','catchUrl'):
        if k in f: n[k]=f[k]
    n['categories']=n.pop('cats'); n['categoriesMaybe']=n.pop('catsMaybe')
    n['catchmentPostcodes']=None
    n['verifiedOn']=VERIFIED
    if f.get('audience') and not isinstance(n.get('audience'),str): n['audience']=f['audience']
    if sid=='djirra-abbotsford': n['audience']='aboriginal_women'
    out.append(n)
json.dump(report,open(ROOT/'data-src/audit-fixes.json','w'),indent=1,ensure_ascii=False)
meta['services']=out
(ROOT/'data/services.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
(ROOT/'data/services.js').write_text('window.NAV_SERVICES='+json.dumps(meta,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(out),'services');print('\n'.join(report))
