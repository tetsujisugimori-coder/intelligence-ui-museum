from pathlib import Path
p=Path(__file__).resolve().parent
source='\n'.join((p/n).read_text() for n in ('interaction.cjs','portal.js'))
assert '</script' not in source.lower()
(p/'IUM-V3-Interaction.html').write_text((p/'portal.html').read_text().replace('<!--BUNDLE-->','<script>'+source+'</script>'))
