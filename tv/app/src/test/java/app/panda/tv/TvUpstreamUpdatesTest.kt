package app.panda.tv

import app.panda.tv.data.TvUpstreamBaseline
import app.panda.tv.data.TvUpstreamStatus
import app.panda.tv.data.TvUpstreamUpdates
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TvUpstreamUpdatesTest {
    private val baseline = TvUpstreamBaseline("7788dev/PandaTv", "master", "a".repeat(40))

    @Test
    fun `checks the adopted commit and reports new upstream commits`() {
        var requestedUrl: String? = null
        val comparison = TvUpstreamUpdates.check(baseline) { url ->
            requestedUrl = url
            """{"status":"ahead","ahead_by":3,"behind_by":0}""" to url
        }

        assertEquals(baseline.apiUrl, requestedUrl)
        assertEquals(TvUpstreamStatus.AVAILABLE, comparison.status)
        assertEquals(3L, comparison.aheadBy)
        assertTrue(baseline.compareUrl.startsWith("https://github.com/7788dev/PandaTv/compare/"))
    }

    @Test
    fun `reports current and rewritten upstream history`() {
        val current = TvUpstreamUpdates.check(baseline) { url ->
            """{"status":"identical","ahead_by":0,"behind_by":0}""" to url
        }
        val rewritten = TvUpstreamUpdates.check(baseline) { url ->
            """{"status":"diverged","ahead_by":2,"behind_by":1}""" to url
        }

        assertEquals(TvUpstreamStatus.CURRENT, current.status)
        assertEquals(TvUpstreamStatus.HISTORY_CHANGED, rewritten.status)
        assertEquals(1L, rewritten.behindBy)
    }

    @Test
    fun `rejects malformed baselines and responses`() {
        assertFalse(runCatching { TvUpstreamBaseline("https://example.com", "master", "a".repeat(40)) }.isSuccess)
        assertFalse(runCatching { TvUpstreamBaseline(baseline.repository, "../settings", baseline.adoptedCommit) }.isSuccess)
        assertFalse(runCatching { TvUpstreamBaseline(baseline.repository, "feature//broken", baseline.adoptedCommit) }.isSuccess)
        assertFalse(runCatching { TvUpstreamBaseline(baseline.repository, baseline.branch, "short") }.isSuccess)
        assertFalse(runCatching {
            TvUpstreamUpdates.check(baseline) { url -> """{"status":"ahead","ahead_by":-1,"behind_by":0}""" to url }
        }.isSuccess)
        assertFalse(runCatching {
            TvUpstreamUpdates.check(baseline) { _ -> """{"status":"identical","ahead_by":0,"behind_by":0}""" to "https://example.com/redirect" }
        }.isSuccess)
    }
}
