# Valle de Aburrá Nowcast

[![Tests and deploy](https://github.com/SebaasOchoa6794/valle-aburra-nowcast/actions/workflows/publicar.yml/badge.svg)](https://github.com/SebaasOchoa6794/valle-aburra-nowcast/actions/workflows/publicar.yml)

A live, mobile-first rain map for Medellín and its metropolitan area in Colombia.

**[Open the live map](https://sebaasochoa6794.github.io/valle-aburra-nowcast/)** · [Leer en español](README.es.md)

The project started in December 2026, while the city's public rain radar was reported out of service. It combines 176 rain gauges with the radar images that are still published to show where it is raining, where it is dry, and where nobody is measuring.

> **Status: pilot.** The pipeline is running a 7-day reliability test that started on December 31, 2026. It has not yet been checked against a real storm, and it does not forecast rain. This is an unofficial community tool and does not replace alerts from SIATA, the local early-warning system.

![Zones ranked by rainfall, using sample data](docs/img/sample-rain.jpg)

*Sample data: the yellow banner says "Example: this rain is made up". The interface is in Spanish because its users are in Medellín.*

## The problem worth reading about

The first version showed rain over most of Medellín on a dry night.

1. **Symptom.** The radar layer was green and blue while every gauge in the valley read zero.
2. **Evidence.** Across 12 radar frames covering one hour, 94% of the echoes near gauges showed up in at least 60% of the frames. Storms move; these did not.
3. **Likely cause.** The radar beam was bouncing off mountains and buildings, known as ground clutter.
4. **Fix.** Each radar pixel is now compared with gauges within 3 km and with its own recent history. Fixed echoes over dry ground are hidden. The rest are labeled *confirmed*, *possible* or *unconfirmed*.
5. **Second pass.** The first filter still announced "possible rain" because of weak noise, so the thresholds were tightened and replayed over 10 captured frames.

![Radar before and after filtering](docs/img/radar-before-after.jpg)

*Left: unfiltered, 10:03 p.m. Right: filtered, 10:24 p.m. Same dry night, December 31, 2026.*

The known trade-off is that very light drizzle could be hidden before a gauge records it. Unfiltered frames are kept so the filter can be audited.

## How it works

```mermaid
flowchart LR
  T[Cloudflare Worker<br/>every 15 min] --> A[GitHub Actions<br/>3 captures, 5 min apart]
  G[176 rain gauges] --> A
  R[Radar images] --> A
  A --> Q{Quality checks}
  Q -- pass --> D[Versioned data branch]
  Q -- fail --> L[Keep last valid data]
  L --> D
  D --> M[Static map<br/>GitHub Pages]
```

- **No backend to scale.** Visitors only download static files.
- **One source can fail.** The other keeps updating, and the last valid reading stays visible with its real time.
- **Old data looks old.** After 15 minutes the map warns about a delay; after 30 it turns gray.
- **"Not measured" is not "dry".** Areas more than 3 km from a gauge are hatched instead of guessed.
- **Estimates look like estimates.** Color is solid within 1 km of a wet gauge, then fades. Radar shapes the patch when both sources agree.
- **Location stays on the device.** It is never sent to this project.
- **Running cost: USD 0** on free tiers.

## Stack

| Part | Technology |
| --- | --- |
| Data pipeline | Python 3.12, NumPy, Pillow |
| Map | JavaScript, Leaflet, no framework or build step |
| Scheduling | Cloudflare Workers cron, GitHub Actions as runner and backup |
| Hosting | GitHub Pages |
| Tests | 17 Python and 5 JavaScript unit tests, run before every deploy |

## Run it locally

Requires Python 3.12 or later.

```sh
pip install -r requirements.txt
python -m unittest discover -s tests
herramientas/ver.sh   # sample rain at http://127.0.0.1:8123/
```

## Limitations

- Data can lag actual rain by 10 to 15 minutes.
- Intensity is a 15-minute average, not an instant reading.
- The gauge feed gives one timestamp for the whole file, so an offline gauge may look dry. Stations reading zero while their neighbors record clear rain are flagged as doubtful.
- The data comes from public SIATA endpoints that are undocumented and may change.

## How it was built

Sebastian Taborda Ochoa defined the problem, set the budget and constraints, approved the architecture and key decisions, and tested the result on a real phone. The code and documentation were written with Claude, an AI assistant.

Detailed documentation is in Spanish: [architecture](docs/arquitectura.md), [methodology](docs/metodologia.md), [data format](docs/api-estatica.md), [operations](docs/operacion.md) and [decision records](docs/adr/README.md).

## Credits

Rain and radar data: SIATA, Área Metropolitana del Valle de Aburrá. Boundaries: DANE and Alcaldía de Medellín. Map: OpenStreetMap contributors. Map library: Leaflet.

## License

The project's own code is available under the [MIT License](LICENSE). The license does not cover SIATA data, boundary data, map tiles or Leaflet, which keep their own terms.
