/**
 * Vstavané verejné zdroje TV programu (XMLTV z epgshare01.online, aktualizované denne) pre krajiny
 * mimo SK/CZ. Berieme len hlavné stanice s filmami a seriálmi (bez správ, športu, nákupov, regionálnych
 * a +1 verzií). Vlastný zdroj: TV_XMLTV_<KRAJINA>, vlastný zoznam staníc: TV_CHANNELS_<KRAJINA>.
 */
const EPG = (f: string) => `https://epgshare01.online/epgshare01/epg_ripper_${f}.xml.gz`;

export const TV_SOURCES: Record<string, { url: string; channels: string[] }> = {
  US: {
    url: EPG("US2"),
    channels: [
      "ABC.National.Feed.us2", "NBC.East.Stream.us2", "CBS.Streaming.SD.East.feed.us2",
      "HBO.East.us2", "HBO2.HD.us2", "HBO.Comedy.HD.us2", "HBO.Drama.us2", "HBO.Hits.us2", "HBO.Movies.us2", "HBO.Signature.HD.us2",
      "Paramount+.with.Showtime.HD.us2", "Showtime.2.HD.us2", "Starz.HD.us2", "Starz.Encore.HD.us2", "Cinemax.HD.us2",
      "AMC.HD.us2", "FX.HD.us2", "FXX.HD.us2", "FX.Movie.Channel.HD.us2", "TNT.HD.us2", "TBS.HD.us2", "USA.Network.HD.us2",
      "Syfy.HD.us2", "Paramount.Network.HD.us2", "Comedy.Central.HD.us2", "Freeform.HD.us2", "Bravo.HD.us2",
      "Hallmark.Channel.HD.us2", "Hallmark.Mystery.HD.us2", "Lifetime.HD.us2",
    ],
  },
  GB: {
    url: EPG("UK1"),
    channels: [
      "BBC.One.Lon.HD.uk", "BBC.Two.HD.uk", "BBC.Three.HD.uk", "BBC.Four.HD.uk", "ITV1.HD.uk", "ITV2.HD.uk", "ITV3.HD.uk", "ITV4.HD.uk",
      "Channel.4.HD.uk", "E4.HD.uk", "More4.HD.uk", "Film4.HD.uk", "Channel.5.HD.uk",
      "Sky.Atlantic.HD.uk", "Sky.Comedy.HD.uk", "Sky.Crime.HD.uk", "Sky.Witness.HD.uk", "Sky.Drama.HD.uk",
      "Sky.Premiere.uk", "Sky.Cinema.Hits.HD.uk", "Sky.Cinema.Select.uk", "Sky.Action.HD.uk", "Sky.Cinema.Comedy.uk",
      "U.and.Dave.HD.uk", "U.and.Drama.uk", "U.and.alibi.HD.uk", "U.and.GOLD.HD.uk", "U.and.W.HD.uk", "GREAT!.movies.uk", "GREAT!.tv.uk",
    ],
  },
  DE: {
    url: EPG("DE1"),
    channels: [
      "Das.Erste.de", "ZDF.de", "RTL.de", "SAT.1.de", "ProSieben.de", "kabel.eins.de", "RTLZWEI.de", "VOX.de", "3sat.de", "ARTE.de",
      "Tele.5.de", "sixx.de", "NITRO.de", "RTLup.de", "SAT.1.Gold.de", "ProSieben.MAXX.de", "Comedy.Central.de", "ONE.de", "ZDFneo.de",
      "WDR.de", "NDR.de", "BR.de", "ANIXE.de",
    ],
  },
  PL: {
    url: EPG("PL1"),
    channels: [
      "TVP.1.HD.pl", "TVP.2.HD.pl", "Polsat.pl", "TVN.pl", "TV.Puls.pl", "TVN.7.pl", "PULS.2.pl", "Polsat.2.HD.pl", "TVP.Kultura.pl",
      "Polsat.Film.pl", "Polsat.Seriale.pl", "Polsat.Comedy.Central.Extra.pl", "TVN.Fabuła.HD.pl", "Kino.Polska.pl", "STOPKLATKA.pl",
      "CANAL+.PREMIUM.HD.pl", "CANAL+.1.pl", "CANAL+.Film.pl", "CANAL+.Seriale.HD.pl", "HBO.pl", "HBO2.HD.pl", "HBO3.HD.pl",
      "Cinemax.HD.pl", "AXN.pl", "Epic.Drama.HD.pl", "Ale.kino+.HD.pl", "Comedy.Central.HD.pl", "FOX.Comedy.HD.pl", "Kino.TV.HD.pl",
    ],
  },
  TR: {
    url: EPG("TR3"),
    channels: [
      "TRT1.HD.tr", "KANAL.D.HD.tr", "STAR.TV.HD.tr", "ATV.HD.tr", "SHOW.TV.HD.tr", "NOW.tr", "TV8.HD.tr", "KANAL.7.HD.tr", "BEYAZ.TV.HD.tr",
      "TEVE2.HD.tr", "360.HD.tr", "A2.HD.tr", "TV8,5.HD.tr", "TRT.2.HD.tr",
      "SİNEMA.TV.HD.tr", "SİNEMA.TV.2.HD.tr", "SİNEMA.YERLİ.HD.tr", "SİNEMA.TV.AKSİYON.HD.tr", "SİNEMA.KOMEDİ.HD.tr", "SİNEMA.AİLE.HD.tr", "SİNEMA.TV.1001.HD.tr",
    ],
  },
  IT: {
    url: EPG("IT1"),
    channels: [
      "Rai1.it", "Rai2.it", "Rai3.it", "Rai4.it", "Rai5.it", "RaiMovie.it", "RaiPremium.it", "Canale.5.it", "Italia.1.it", "Rete.4.it",
      "Italia.2.it", "20.it", "Iris.it", "27.Twentyseven.it", "Cine34.it", "Top.Crime.it", "Giallo.TV.it", "LA7.HD.it", "LA7.CINEMA.it",
      "TV8.HD.it", "cielo.it", "Nove.it", "Real.Time.it", "Sky.Uno.it", "Sky.Atlantic.it", "Sky.Serie.it", "Sky.Investigation.it", "Sky.Crime.it",
      "Sky.Cinema.Uno.it", "Sky.Cinema.Due.it", "Sky.Cinema.Collection.it", "Sky.Cinema.Family.it", "Sky.Cinema.Action.it",
      "Sky.Cinema.Suspense.it", "Sky.Cinema.Romance.it", "Sky.Cinema.Drama.it", "Sky.Cinema.Comedy.it",
    ],
  },
  ES: {
    url: EPG("ES1"),
    channels: [
      "La.1.es", "La.2.es", "Antena.3.es", "Cuatro.es", "Telecinco.es", "laSexta.es", "Neox.es", "Nova.es", "Mega.es", "Atreseries.es",
      "FDF.Telecinco.es", "Divinity.es", "Energy.es", "Be.Mad.es", "BOM.Cine.es", "TEN.es", "Paramount.Network.es", "AXN.es", "AXN.Movies.es",
      "Calle.13.es", "COSMO.es", "Warner.TV.es", "Comedy.Central.HD.es", "Movistar.Plus+.es", "Cine.Español.por.M+.es", "Somos.es", "Telemadrid.es",
    ],
  },
};
