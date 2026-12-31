"""Invented questions for the SmartRecruiters and Workable test forms.

Their first version held question texts read from a project under a noncommercial license. This script replaced every text that is not
also in our other test forms by one written here, with the same kind of field. It ran once, on December 30, 2026, and is kept to show how.
"""
import itertools, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
norm = lambda text: re.sub(r'[^a-z0-9]+', ' ', text.lower()).strip()
TRADES = ['line cook', 'forklift driver', 'dental assistant', 'bookkeeper', 'florist', 'plumber', 'school bus driver', 'baker', 'locksmith', 'receptionist', 'welder', 'landscaper']
THINGS = ['a cash register', 'a pallet jack', 'a floor scrubber', 'a label printer', 'a point-of-sale tablet', 'a bucket truck', 'a sewing machine', 'an espresso machine', 'a riding mower', 'a table saw']
PLACES = ['our Maple Street shop', 'the north depot', 'the harbor office', 'our training kitchen', 'the second floor workshop']
YES = [q for pair in itertools.zip_longest(
    [f'Have you worked as a {t} before?' for t in TRADES], [f'Can you use {t} without help?' for t in THINGS], [f'Could you start your shift at {p}?' for p in PLACES],
    [f'Do you know someone who works at {p}?' for p in PLACES], [f'Would you train a new {t}?' for t in TRADES], [f'Have you ever repaired {t}?' for t in THINGS],
    [f'Is {p} close enough for you?' for p in PLACES], [f'Do you want to hear about other {t} openings?' for t in TRADES], [f'May we test how you use {t}?' for t in THINGS]) for q in pair if q]
LONG = [f'{a} {b}' for b, a in itertools.product(['Two or three sentences are fine.', 'Take the space you need.', ''], [
    'What would your last team say about you?', 'Describe a busy day you handled well.', 'Which part of this work do you like least?', 'What should we know about your schedule?', 'Tell us about a mistake and what came after it.',
    'What makes a good neighbor of a noisy workshop?', 'How do you keep your tools in order?', 'Which customer do you still remember, and why?', 'How do you explain a delay to somebody who waits?', 'What did you learn in the last month?',
    'What pay do you have in mind, and why?', 'If you said yes above, tell us more.', 'How do you plan a week with three deadlines?', 'What would you change in your last workplace?', 'Which three words fit you at 6 in the morning?', 'How did you find this opening?', 'What do you do when a delivery is short?', 'Who taught you the most?', 'What does a clean kitchen mean to you?', 'How do you calm down an upset customer?'])]
SHORT = ['Which part of town suits you?', 'If somebody sent you, who was it?', 'Which other name do your papers show?', 'Your last job title, in your words', 'The tool you use most', 'If you chose Other, which one?', 'Best time to call', 'Name of your last school project', 'How many keys did you carry in your last job?', 'The nearest bus stop to you', 'Which shop did you visit last?', 'A word that describes your work', 'Your shoe size for safety boots', 'Your shirt size', 'Which team do you want to join?', 'Name of a machine you know well', 'Relation to the person who works here', 'When were you here before?', 'Which day is hardest for you?', 'Your favorite shift', 'What do people call you?', 'Which street is the shop on?', 'The number of your locker, if you had one', 'How far is the shop from you?', 'Which badge did you carry?', 'Pay per hour in your last job', 'Your usual lunch time', 'The song of your last team', 'Which newspaper had the notice?', 'What would you like to be asked?', 'How long would you stay?', 'Which bus do you take?', 'A second phone number', 'The month you like to travel', 'Your team in one word', 'Which door do you use?', 'What is on your desk?', 'Your next course', 'Which gloves do you need?', 'One thing you can teach us']
NUMBER = ['Pay you expect for a month', 'How many people did you lead at most?', 'How many ovens can you run at once?', 'How many orders did you pack in an hour?', 'Pay you expect for a week', 'How many plants did you look after?', 'How many rooms did you clean in a shift?', 'How many calls did you take in a day?']
TICK = ['I agree to get the shop letter by email.', 'I certify that what I wrote here is true.', 'I understand that a false answer can end my application.', 'I agree to a call about other openings.', 'I acknowledge the house rules of Harbor Co.', 'I consent to a short work test.', 'I have added both my resume and my letter.', 'I authorize Harbor Co to ask my last school about me.', 'I agree that my papers are kept for one season.', 'I confirm that I filled this in myself.', 'I accept that the shift plan can change.', 'I agree to wear the uniform.', 'I understand that this is no offer.', 'I certify that nobody paid me to apply.', 'I consent to photos at the open day.', 'I agree to get text messages about my shift.', 'I acknowledge the notice on the shop door.']
FILES = ['Upload a picture of your last work', 'Upload your forklift card', 'Upload your food handler card', 'Upload a list of your tools', 'Upload your last school paper', 'Upload a drawing of your workplace', 'Upload your course papers', 'Upload your work plan', 'Upload your shop photo', 'Upload your safety card']
PICK = ['Which team do you want to work in?', 'How long have you done this kind of work?', 'Which shift suits you best?', 'Where did you see this opening?', 'How did you travel to your last job?', 'What did you do last?', 'How well do you know our shop?', 'Which size of team do you like?', 'How soon could you visit us?', 'Which season is your best?', 'How many days a week do you want?', 'What kind of contract do you look for?', 'How do you like to get your plan?', 'Which part of the shop do you know?', 'How do you want us to reach you?', 'Which group do you count yourself to?', 'How long is your way to us?', 'What did you study last?', 'Who should train you?', 'Which break time suits you?', 'What do you bring with you?', 'How did your last job end?', 'Which floor do you like?', 'Which tasks do you want to learn?', 'Which tools do you own?', 'Which fields have you worked in?', 'Which of these jobs have you done?', 'Which cards do you hold?', 'Which languages did your last customers speak?', 'Which parts of the week are free?', 'Which kind of customer do you know best?', 'Which age group are you in?', 'Which of these fits you today?', 'What do you want to earn in a month?', 'Which place would you move to?', 'How did you hear from us before?', 'Which of these shops do you know?', 'What did you like about us?', 'Which route do you take?', 'How do you describe your last boss?', 'Which holidays do you want off?', 'What would you like to do in a year?', 'Which music plays at your work?', 'Which news do you want from us?', 'Which kind of place do you like to work in?', 'Which goods do you know?', 'Who do you live with?', 'Which weather do you like to work in?', 'Which start time suits you?', 'Which papers do you have with you?', 'Which age do you teach?', 'Which plan fits you?', 'Which team did you leave?', 'What kind of lunch do you like?', 'Which orders did you pack?', 'Which of the jobs on the board is yours?', 'Which boats do you know?', 'Which rooms did you paint?', 'Which engines do you know?', 'Which plants do you know?', 'Which shelves did you fill?', 'Which bread do you bake?', 'Which roads do you know?', 'Which prices do you know?', 'Which keys do you need?']
WORDS = ['Kitchen', 'Warehouse', 'Front desk', 'Garden', 'Workshop', 'Delivery', 'Harbor', 'Night shift', 'Office', 'School', 'Bakery', 'Garage', 'Stock room', 'Market stall', 'Laundry', 'Print shop', 'Paint shop', 'Boat yard', 'Greenhouse', 'Clinic', 'Library', 'Mail room', 'Cold store', 'Tool shed', 'Showroom']
SURE = {'city': 'Which city do you live in?', 'state': 'Which state do you live in?', 'country': 'Country of residence', 'cityState': 'Current location', 'linkedin': 'LinkedIn', 'github': 'GitHub', 'letterFile': 'Cover letter', 'highestEducation': 'Highest level of education'}
OWN = {'gender': ['Female', 'Male', 'Non-binary', 'I prefer not to say'], 'ethnic': ['Asian', 'Black', 'Hispanic or Latino', 'White', 'Two or more', 'I prefer not to say'], 'race': ['Asian', 'Black', 'Hispanic or Latino', 'White', 'Two or more', 'I prefer not to say'],
       'veteran': ['I am a protected veteran', 'I am not a protected veteran', 'I prefer not to say'], 'disab': ['Yes', 'No', 'I prefer not to say'], 'hear': ['Friend', 'Notice board', 'Our website', 'Sign on the door', 'Other'], 'find': ['Friend', 'Notice board', 'Our website', 'Sign on the door', 'Other'], 'pronoun': ['He/him', 'She/her', 'They/them', 'I prefer not to say'], 'sponsor': ['Yes, now', 'Yes, later', 'No'], 'authori': ['Yes, for any employer', 'Yes, with a sponsor', 'No']}
JOBS = ['Line Cook', 'Shift Lead', 'Bookkeeper', 'Dock Worker', 'Shop Assistant', 'Dental Assistant', 'Route Driver', 'Baker', 'Office Helper', 'Store Manager', 'Welder', 'School Aide', 'Night Clerk', 'Gardener', 'Stock Clerk', 'Receptionist', 'Painter', 'Caretaker', 'Bus Driver', 'Florist']


def main():
    from collections import defaultdict
    other = set(json.load(open(sys.argv[1], encoding='utf-8')))   # the texts of our other test forms, normalized
    more = lambda items: itertools.chain(items, (f'{text} (part {n})' for n in itertools.count(2) for text in items))
    pools = {name: more(list(dict.fromkeys(text.strip() for text in items))) for name, items in dict(yes=YES, long=LONG, short=SHORT, number=NUMBER, tick=TICK, files=FILES, pick=PICK).items()}
    made, saved = {}, json.load(open(os.path.join(HERE, 'saved.json'), encoding='utf-8'))
    before = json.loads(json.dumps(saved['answers']))
    for system in ('smartrecruiters', 'workable'):
        base = os.path.join(HERE, '..', 'sites', system)
        shapes, key = (json.load(open(os.path.join(base, name + '.json'), encoding='utf-8')) for name in ('shapes', 'key'))
        for at, (name, shape) in enumerate(shapes.items()):
            shape['seen'], shape['job'] = 'field kinds as on the system, questions invented (modern/invent.py)', JOBS[at // (2 if system == 'smartrecruiters' else 1) % len(JOBS)]
            here = set()
            for field, sure in zip(shape['fields'], key[name]):
                if field['kind'] == 'consent': field['label'] = 'I have read the privacy notice of Harbor Co and agree to it.'; continue
                if not re.match(r'^(CA_|QA_|[0-9a-f]{8}-)', field['name'] or '') or norm(field['label']) in other and not field.get('options'): continue
                kind, options = field['kind'], field.get('options', [])
                plain = {norm(option) for option in options} == {'yes', 'no'} or kind == 'boolean'
                own = norm(field['label']) in other
                if (kind, field['label']) not in made:
                    text = field['label'] if own else SURE[sure] if sure in SURE else next(pools['yes' if plain else 'tick' if kind in ('checkbox', 'consent') else 'files' if kind in ('file', 'files') else 'number' if kind == 'number' else 'long' if kind in ('textarea', 'paragraph') else 'short' if kind in ('input', 'text', 'date', 'languages', 'work_shifts') else 'pick'])
                    made[kind, field['label']] = text
                text, old = made[kind, field['label']], field['label']
                while text in here: text += ' (again)'
                here.add(text); field['label'] = text; field.pop('note', None)
                if options and not plain and sure not in ('state', 'country'):
                    if sure == 'highestEducation': field['options'] = ['High School Diploma', "Associate's Degree", "Bachelor's Degree", "Master's Degree", 'Doctorate']; continue
                    if kind == 'checkbox': field['options'] = ['Confirmed']
                    elif own and any(word in norm(text) for word in OWN): field['options'] = next(list(choices) for word, choices in OWN.items() if word in norm(text))
                    else: field['options'] = [WORDS[(at + n) % len(WORDS)] + ('' if n < len(WORDS) else f' {n // len(WORDS) + 1}') for n in range(min(len(options), 40))]
                new = field.get('options') or []
                if options and options != new and not plain and kind != 'checkbox':   # a choice somebody saved stays a choice
                    kept = [one for one in options if any(one in ([each['answer']] if isinstance(each['answer'], str) else each['answer']) for answers in before.values() for each in answers if norm(each['ask']) == norm(old))]
                    new = field['options'] = list(dict.fromkeys(kept + new))
                for answers in saved['answers'].values():
                    for each in answers:
                        if text != old and norm(each['ask']) == norm(old): each['ask'] = text
                for person in saved['right'].values():
                    spot = person.get(name, {}); index = str(shape['fields'].index(field))
                    if index in spot and options and isinstance(spot[index], str) and spot[index] in options and spot[index] not in new: raise SystemExit(f'{name} {index}: {spot[index]} is no choice any more')
        json.dump(shapes, open(os.path.join(base, 'shapes.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(', ', ': '))
    json.dump(saved, open(os.path.join(HERE, 'saved.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
    print(len(made), 'questions, all of them invented or also in our other test forms')


if __name__ == '__main__': main()
