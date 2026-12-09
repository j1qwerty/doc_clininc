"""Browser acceptance test; requires Python playwright and installed Chromium."""
import json, os, shutil, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright, expect
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with tempfile.TemporaryDirectory() as data:
    port=19084
    server=subprocess.Popen(['node','server.mjs'],cwd=root,env={**os.environ,'PORT':str(port),'CLINIC_DATA':data},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    url=f'http://127.0.0.1:{port}'
    try:
        for _ in range(100):
            try: urllib.request.urlopen(url+'/api/setup',timeout=1); break
            except OSError: time.sleep(.1)
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('chrome')
            browser=p.chromium.launch(headless=True,**({'executable_path':executable} if executable else {}))
            doc=browser.new_context(viewport={'width':1440,'height':900}).new_page(); assistant=browser.new_context(viewport={'width':1100,'height':850}).new_page()
            errors=[]
            for page in (doc,assistant):
                page.on('pageerror',lambda error: errors.append(str(error)))
                page.on('dialog',lambda d:d.accept())
            doc.goto(url); doc.get_by_label('Doctor password').fill('doctor-demo-123');doc.get_by_label('Assistant password').fill('assistant-demo-123');doc.get_by_role('button',name='Initialize clinic').click()
            def login(page, role, password, device):
                page.get_by_label('Account').select_option(role);page.get_by_label('Password',exact=True).fill(password);page.get_by_label('Device name').fill(device);page.get_by_role('button',name='Sign in').click();expect(page.get_by_text('Connected',exact=True)).to_be_visible()
            login(doc,'doctor','doctor-demo-123','Doctor PC')
            expect(doc.get_by_role('heading',name='First-run setup')).to_be_visible()
            expect(doc.get_by_role('heading',name='Network access')).to_be_visible()
            expect(doc.get_by_role('heading',name='Virtual workstation',exact=True,level=2)).to_be_visible()
            doc.get_by_role('button',name='Finish setup').click()
            expect(doc.get_by_role('heading',name='Clinic deployment')).to_be_visible()
            assistant.goto(url);login(assistant,'assistant','assistant-demo-123','Packing monitor')
            expect(doc.get_by_text('Packing monitor',exact=True)).to_be_visible(timeout=15000)
            expect(assistant.get_by_role('button',name='Workstations & Devices')).to_have_count(0)
            doc.get_by_role('button',name='Medicines',exact=True).click();doc.get_by_role('button',name='+ Add medicine').click();doc.get_by_label('Brand',exact=True).fill('Paracetamol');doc.get_by_label('Generic',exact=True).fill('Demo generic');doc.get_by_label('Strength',exact=True).fill('500 mg');doc.get_by_label('Dosage form').fill('Tablet');doc.get_by_label('Pack unit').fill('tablet');doc.get_by_role('button',name='Save medicine').click();expect(doc.get_by_text('Paracetamol',exact=True)).to_be_visible()
            doc.get_by_role('button',name='Prescriptions',exact=True).click();doc.get_by_label('Patient / visit name').fill('Synthetic patient');search=doc.get_by_role('combobox');search.fill('paracetaol');expect(doc.get_by_role('option')).to_have_count(1);search.press('ArrowDown');search.press('Enter');
            for label,val in [('Dose','Test dose'),('Route','Test route'),('Frequency','Test frequency'),('Duration','Test duration'),('Pack quantity','2')]:doc.get_by_label(label,exact=label!='Pack quantity').fill(val)
            doc.get_by_role('button',name='Review & issue').click();doc.get_by_role('button',name='Issue to assistant').click();expect(assistant.get_by_text('#1 · Synthetic patient')).to_be_visible();
            doc.get_by_role('button',name='View assistant screen').click();expect(doc.locator('#preview').get_by_text('#1 · Synthetic patient')).to_be_visible();assistant.get_by_role('button',name='Details').click();expect(doc.locator('#preview').get_by_text('Issued',exact=False)).to_be_visible()
            assistant.get_by_role('checkbox',name='Check Paracetamol').check();expect(assistant.get_by_role('button',name='Mark packed')).to_be_enabled();assistant.get_by_role('button',name='Mark packed').click();expect(assistant.get_by_text('No matching prescriptions.')).to_be_visible();
            doc.get_by_role('button',name='History',exact=True).click();doc.locator('#content').get_by_role('button',name='Amend').click();doc.get_by_label('Pack quantity').fill('3');doc.get_by_label('Reason for amendment').fill('Synthetic revision');doc.get_by_role('button',name='Review & save amendment').click();doc.get_by_role('button',name='Save and alert assistant').click();expect(assistant.get_by_text('Update pending',exact=True)).to_be_visible();assistant.get_by_role('button',name='Review changes').click();expect(assistant.get_by_text('Before:',exact=False)).to_be_visible();assistant.get_by_label('Reconciliation note').fill('Test reconciliation only');assistant.get_by_role('button',name='Acknowledge revision 2').click();assistant.get_by_role('checkbox',name='Check Paracetamol').check();assistant.get_by_role('button',name='Mark packed').click();expect(assistant.get_by_text('No matching prescriptions.')).to_be_visible()
            doc.get_by_role('button',name='Settings',exact=True).click();doc.get_by_label('View medicine catalogue').uncheck();expect(assistant.get_by_role('button',name='Medicines',exact=True)).to_have_count(0)
            # Stage 3: verify inventory, patient linking and packing confirmation from the UI.
            doc.get_by_role('button',name='View assistant screen',exact=True).click()
            doc.get_by_role('button',name='Inventory',exact=True).click()
            expect(doc.get_by_role('heading',name='Inventory',exact=True)).to_be_visible()
            doc.get_by_role('button',name='Receive / opening',exact=True).click()
            doc.get_by_label('Movement').select_option('opening')
            doc.get_by_label('Batch / lot number').fill('BROWSER-LOT')
            doc.get_by_label('Expiry date').fill('2099-12-31')
            doc.get_by_label('Quantity (tablet)',exact=True).fill('10')
            doc.get_by_label('Reason / reference').fill('Synthetic opening count')
            doc.locator('#stage3-form').get_by_role('button',name='Save',exact=True).click()
            expect(doc.get_by_text('10 usable',exact=True)).to_be_visible()
            doc.get_by_role('button',name='Tracking',exact=True).click()
            doc.get_by_label('Enable automatic deduction on confirmed packing').check()
            doc.get_by_label('Low-stock threshold (tablet)').fill('2')
            doc.get_by_label('I have reviewed actual stock, batch quantities and the deduction policy').check()
            doc.locator('#stage3-form').get_by_role('button',name='Save',exact=True).click()
            expect(doc.get_by_text('Tracked',exact=True)).to_be_visible()
            doc.get_by_role('button',name='Patients',exact=True).click()
            doc.get_by_role('button',name='+ New patient').click()
            doc.get_by_label('Patient name',exact=True).fill('Synthetic profile')
            doc.get_by_label('Private clinical notes (doctor only)').fill('Synthetic confidential note')
            doc.locator('#stage3-form').get_by_role('button',name='Save',exact=True).click()
            expect(doc.get_by_text('Synthetic profile',exact=True)).to_be_visible()
            doc.get_by_role('button',name='New visit',exact=True).click()
            doc.locator('#stage3-form').get_by_role('button',name='Save',exact=True).click()
            expect(doc.get_by_label('Patient / visit name')).to_have_value('Synthetic profile')
            expect(doc.get_by_text('Linked patient visit',exact=True)).to_be_visible()
            search=doc.get_by_role('combobox');search.fill('paracetaol');expect(doc.get_by_role('option')).to_have_count(1);search.press('ArrowDown');search.press('Enter')
            for label,val in [('Dose','Test dose'),('Route','Test route'),('Frequency','Test frequency'),('Duration','Test duration'),('Pack quantity','2')]:doc.get_by_label(label,exact=label!='Pack quantity').fill(val)
            doc.get_by_role('button',name='Review & issue').click();doc.get_by_role('button',name='Issue to assistant').click()
            expect(assistant.get_by_text('#2 · Synthetic profile')).to_be_visible()
            assistant.get_by_role('checkbox',name='Check Paracetamol').check();expect(assistant.get_by_role('button',name='Mark packed')).to_be_enabled();assistant.get_by_role('button',name='Mark packed').click()
            expect(assistant.get_by_role('heading',name='Confirm packing and stock')).to_be_visible()
            expect(assistant.get_by_text('Batch BROWSER-LOT',exact=False)).to_be_visible()
            assistant.get_by_label('Verified actual batch quantities and reconciliation').check();assistant.get_by_role('button',name='Confirm packed & deduct stock').click()
            expect(assistant.get_by_text('No matching prescriptions.')).to_be_visible()
            doc.get_by_role('button',name='Inventory',exact=True).click();expect(doc.get_by_text('8 usable',exact=True)).to_be_visible()
            doc.get_by_role('button',name='Patients',exact=True).click();doc.get_by_role('button',name='Visits & history').click();expect(doc.get_by_text('Prescription #2',exact=False)).to_be_visible();doc.get_by_role('button',name='Close dialog').click()
            expect(assistant.get_by_role('button',name='Inventory',exact=True)).to_have_count(0)
            expect(assistant.get_by_role('button',name='Patients',exact=True)).to_have_count(0)
            doc.get_by_role('button',name='Settings',exact=True).click();doc.get_by_label('View inventory',exact=True).check();doc.get_by_label('View patient profiles and visits',exact=True).check();expect(assistant.get_by_role('button',name='Inventory',exact=True)).to_be_visible();expect(assistant.get_by_role('button',name='Patients',exact=True)).to_be_visible()
            assistant.get_by_role('button',name='Patients',exact=True).click();assistant.get_by_role('button',name='Visits & history').click();expect(assistant.get_by_text('Synthetic confidential note')).to_have_count(0);assistant.get_by_role('button',name='Close dialog').click();assistant.get_by_role('button',name='Packing queue').click()
            assistant.set_viewport_size({'width':390,'height':844});expect(assistant.get_by_role('button',name='Packing queue')).to_be_visible();assert assistant.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert not errors,errors
            browser.close()
            print('PASS: first-run deployment setup; connected sessions; two browser sessions; catalogue; typo search; issue; live preview; pack; amend; review; repack; permissions; inventory opening and deduction; patient visit linkage; private notes; mobile width')
    finally:
        server.terminate();server.wait(timeout=10)
