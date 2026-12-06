# Match data

Ball-by-ball data from [Cricsheet](https://cricsheet.org/) is made available under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/). The [original license](CRICSHEET-LICENSE.txt) accompanies this derivative database.

The bundled replay data retains chase deliveries for matches 1359530 and 1359489. The pre-match files use only fixture details, toss decisions and each team's player list from its most recent earlier match. Players from those earlier appearances are potential watchlist subjects, with selection for this fixture unconfirmed.

The historical index covers Cricsheet IPL matches from April 2008 through the fixture cutoff. Its records describe batters who scored 90–99 in successful, target-reaching regulation chases. “Finished” means the batter was at the crease at the end of the chase and remained unbeaten. Match counts measure all indexed matches, including those without a qualifying chase. Searches exclude the entire current match day.

To reproduce, download [the IPL JSON archive](https://cricsheet.org/downloads/ipl_json.zip) and run `python scripts/prepare_data.py PATH_TO_ARCHIVE`. The full archive is unnecessary at runtime.
