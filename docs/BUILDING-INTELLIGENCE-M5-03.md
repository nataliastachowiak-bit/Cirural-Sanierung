# Building Intelligence · M5-03 Release and GIS Source Register

Stand: 12.12.2026 · ResourceLoop AI · Pilot branch `pilot/ihk-protected`

## Release

- Commit: `84d102a97bfb70746f8432abe3a8b27356ae0707`
- Render deployment: `dep-dcek756k1f9s73ajo8c0` · LIVE, 12.12.2026, 12:53 MEZ.
- PDF: risk records are paginated as complete blocks; risk section starts on a new page.
- Excel: ExcelJS formatting, frozen first row, filters, wrapped text, readable widths/heights.
- Risk-source links are shown in the UI and included in the exported source register.
- Render configured build ran lint, Vite build and pilot security tests. A manual browser download and visual review of the new files remains open.

## Official sources identified

| Risk domain | Source | Data availability and limitations |
|---|---|---|
| Heavy rain · Bielefeld | [City WMS overview](https://bielefeld01.de/md/WMS/starkregengefahren?FORMAT=HTML_WMS) | Municipal simulation prepared in 2019; layer metadata last updated 06.10.2021; map scale 1:1,000; CC BY 4.0. Must choose the correct rainfall scenario/layer and inspect the specific location. |
| River flooding · NRW | [NRW flood hazard maps](https://www.hochwasserkarten.nrw.de/) · [OpenGeodata NRW downloads](https://www.opengeodata.nrw.de/produkte/umwelt_klima/wasser/hochwasser/hwrm/) | Official WMS/WFS and downloadable hazard/risk map data. No site-specific result has been queried in this release. |
| Geology · NRW | [Geological Survey NRW · IS GK 50](https://data.gov.de/suche/daten/is-gk-50-ds-informationssystem-geologische-karte-von-nordrhein-westfalen-1-50-000-datensatz4c421) | WMS/download service, scale 1:50,000; dataset is still being built and is not full coverage. Not a geotechnical site report. |
| Contaminated sites · Bielefeld | [City contaminated-sites register request](https://service.bielefeld.de/detail/-/vr-bis-detail/dienstleistung/7264774/show) | Simple yes/no information is free; detailed information is restricted to owner/authorized person and may be fee-based. No open public parcel-level dataset. |
| Weather/climate | [DWD Climate Data Center](https://opendata.dwd.de/climate_environment/CDC/) | Open station and gridded datasets; station, time period, variable and representativeness require a documented choice. |

## Data trust rule

The application only links to the official source; it does not automatically claim that a location was queried. All six risk categories remain `UNKNOWN` / `MANUAL_IMPORT_REQUIRED` until the data are actually retrieved, matched to the parcel, dated, checked for scale/coverage, and reviewed. A map link is not a risk result. Geology at 1:50,000 is not a building-site geotechnical report. A contaminated-sites register request is not a sampling result.

## Manual retest checklist

- [ ] Open the live pilot and use a public synthetic test address in Bielefeld.
- [ ] Give GIS consent; confirm the selected address, geocoding status and map marker.
- [ ] Download the PDF; inspect page breaks, complete risk blocks, source references, disclaimers and UNKNOWN states.
- [ ] Download the XLSX; open in Excel/LibreOffice and inspect styling, frozen header, filters, wrapping, widths and full URLs.
- [ ] Verify no source is represented as retrieved data and no UNKNOWN is converted to a low-risk result.
- [ ] Record browser, timestamp, test address, downloaded filenames and any defects before marking M5-03 manually accepted.

## Separate gates

Technical release is LIVE. Manual export/GIS source retest remains open. External expert review, lecturer approval DG-02 and independent user validation remain separate and open.
