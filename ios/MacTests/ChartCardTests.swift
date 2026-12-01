import Testing

struct ChartCardTests {
    private func chart(_ marker: String) -> ChartPayload? {
        guard case let .chart(payload)? = ResponseBlockParser.parse(marker).first else { return nil }
        return payload
    }

    @Test func readsTheChartToolsShapeWithSeveralSeriesAndATargetBand() throws {
        let payload = try #require(chart(#"""
        ::chart {"title":"Poids","type":"line","unit":"kg","x_labels":["01/09","15/09","01/10","15/10"],"series":[{"name":"Poids","values":[77.2,78.9,null,76.4]},{"name":"Moyenne 7 j","values":[77.4,78.1,77.3,76.8]}],"target_min":74,"target_max":76}
        """#))
        #expect(payload.series.map(\.name) == ["Poids", "Moyenne 7 j"])
        #expect(payload.series[0].points.map(\.label) == ["01/09", "15/09", "15/10"])
        #expect(payload.labels == ["01/09", "15/09", "01/10", "15/10"])
        #expect(payload.target == ChartBand(low: 74, high: 76))
    }

    @Test func aSingleSeriesOfPointsStillReadsAsBefore() throws {
        let payload = try #require(chart(#"""
        ::chart {"title":"Pas par jour","type":"bar","unit":"pas","series":[{"name":"Pas","points":[{"x":"Lun","y":8200},{"x":"Mar","y":10400}]}],"average":9300}
        """#))
        #expect(payload.series == [ChartSeriesPayload(name: "Pas", points: [ChartPointPayload(label: "Lun", value: 8200), ChartPointPayload(label: "Mar", value: 10400)])])
        #expect(payload.average == 9300)
        #expect(payload.target == nil)
    }

    @Test func aSingleTargetIsALineAndAnObjectIsARange() throws {
        let line = try #require(chart(#"::chart {"points":[["Lun",62],["Mar",71]],"target":67}"#))
        #expect(line.target == ChartBand(low: 67, high: 67))
        let range = try #require(chart(#"::chart {"points":[["Lun",62],["Mar",71]],"target":{"min":135,"max":165}}"#))
        #expect(range.target == ChartBand(low: 135, high: 165))
    }

    @Test func readsLabelsGivenInsideTheSeries() throws {
        let payload = try #require(chart(#"""
        ::chart {"title":"Recovery 7 jours","type":"line","unit":"%","series":[{"name":"Recovery","x_labels":["mer 25","jeu 26","ven 27","sam 28","dim 29","lun 30","mar 1"],"values":[66,54,61,63,92,62,null]}],"target":67,"caption":"Seuil vert = 67 %"}
        """#))
        #expect(payload.series.first?.points.map(\.label) == ["mer 25", "jeu 26", "ven 27", "sam 28", "dim 29", "lun 30"])
        #expect(payload.target == ChartBand(low: 67, high: 67))
    }

    @Test func keepsThreeSeriesAtMost() throws {
        let payload = try #require(chart(#"""
        ::chart {"x_labels":["Lun","Mar"],"series":[{"name":"Recovery","values":[62,71]},{"name":"Sommeil","values":[80,85]},{"name":"Strain","values":[12,15]},{"name":"HRV","values":[48,55]}]}
        """#))
        #expect(payload.series.count == ChartPayload.maxSeries)
    }

    @Test func aChartWithASinglePointIsLeftAsText() {
        #expect(chart(#"::chart {"points":[["Lun",62]]}"#) == nil)
    }

    @Test func aWeightLineKeepsToItsValuesWhileBarsStartAtZero() {
        let points = [ChartPointPayload(label: "01/09", value: 77.2), ChartPointPayload(label: "01/10", value: 78.9)]
        let line = ChartPayload(style: "line", series: [ChartSeriesPayload(points: points)], target: ChartBand(low: 74, high: 76))
        #expect(line.yDomain.lowerBound > 70)
        #expect(line.yDomain.lowerBound < 74)
        #expect(line.yDomain.upperBound > 78.9)
        let bars = ChartPayload(style: "bar", series: [ChartSeriesPayload(points: points)])
        #expect(bars.yDomain.lowerBound == 0)
    }

    @Test func aCrowdedAxisShowsLabelsFromFirstToLast() {
        let days = (1...30).map { String(format: "%02d/11", $0) }
        let shown = ChartAxis.labels(days, limit: 6)
        #expect(shown.count == 6)
        #expect(shown.first == "01/11")
        #expect(shown.last == "30/11")
        #expect(ChartAxis.labels(["Lun", "Mar"], limit: 6) == ["Lun", "Mar"])
    }

    @Test func metricsCarryADetailAndATone() {
        let blocks = ResponseBlockParser.parse(#"""
        ::metrics {"title":"Bilan sept → nov 2026","items":[{"label":"Poids","value":"-0,8 kg","sub":"77,2 → 76,4 kg","tone":"good"},{"label":"Recovery moy.","value":"70 %","tone":"warn"},{"label":"Courses","value":"27"}],"caption":"VO2 max 40,7"}
        """#)
        #expect(blocks == [.metrics(MetricsPayload(title: "Bilan sept → nov 2026", items: [
            MetricItem(label: "Poids", value: "-0,8 kg", detail: "77,2 → 76,4 kg", tone: .good),
            MetricItem(label: "Recovery moy.", value: "70 %", tone: .warn),
            MetricItem(label: "Courses", value: "27"),
        ], caption: "VO2 max 40,7"))])
    }

    @Test func ringsShowEachValueAgainstItsTarget() {
        let blocks = ResponseBlockParser.parse(#"""
        ::rings {"title":"Macros du jour","items":[{"label":"Protéines","value":112,"target":150,"unit":"g"},{"label":"Glucides","value":240,"target":220,"unit":"g"},{"label":"Fibres","value":8,"target":0}]}
        """#)
        guard case let .rings(rings)? = blocks.first else {
            Issue.record("expected a rings card, got \(blocks)")
            return
        }
        #expect(rings.items.map(\.label) == ["Protéines", "Glucides"])
        #expect(abs(rings.items[0].progress - 112.0 / 150) < 0.0001)
        #expect(rings.items[1].progress > 1)
    }
}
