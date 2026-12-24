"""Optional. Requires Python 3.10+ and jsonschema 4 with format support."""
import json
from pathlib import Path
from jsonschema import Draft202012Validator,FormatChecker
checks=0
for path in sorted(Path(__file__).parent.glob('*.schema.json')):
 s=json.loads(path.read_text());Draft202012Validator.check_schema(s)
 v=Draft202012Validator(s,format_checker=FormatChecker())
 d=json.loads(path.with_name(path.name.replace('.schema.', '.example.')).read_text())
 v.validate(d);checks+=1
 for key in d:
  broken=d.copy();broken.pop(key)
  assert not v.is_valid(broken),key
  checks+=1
 assert not v.is_valid({**d,'patientName':'forbidden'});checks+=1
 if 'arrive' in d:
  assert not v.is_valid({**d,'arrive':'24:60'});checks+=1
print(f'{checks} contract checks passed')
