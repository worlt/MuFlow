package app.panda.tv.data

import app.panda.tv.model.Json
import app.panda.tv.net.PublicNetwork
import java.net.URI
import java.net.URLEncoder

data class TvUpstreamBaseline(val repository: String, val branch: String, val adoptedCommit: String) {
    init {
        require(Regex("[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+").matches(repository))
        require(repository.split('/').none { it == "." || it == ".." })
        require(Regex("[A-Za-z0-9_./-]{1,100}").matches(branch))
        require(branch.split('/').none { it.isEmpty() || it == "." || it == ".." })
        require(Regex("[a-fA-F0-9]{40}").matches(adoptedCommit))
    }

    private val comparison = "$repository/compare/$adoptedCommit...${URLEncoder.encode(branch, "UTF-8")}"
    val compareUrl: String get() = "https://github.com/$comparison"
    val apiUrl: String get() = "https://api.github.com/repos/$comparison?per_page=1"
}

enum class TvUpstreamStatus { CURRENT, AVAILABLE, HISTORY_CHANGED }

data class TvUpstreamComparison(
    val status: TvUpstreamStatus,
    val baseline: TvUpstreamBaseline,
    val aheadBy: Long,
    val behindBy: Long,
)

object TvUpstreamUpdates {
    private const val RESPONSE_LIMIT = 2 * 1024 * 1024

    fun parseBaseline(text: String): TvUpstreamBaseline {
        val row = Json.parseObject(text)
        return TvUpstreamBaseline(
            row["repository"] as? String ?: error("Invalid upstream repository"),
            row["branch"] as? String ?: error("Invalid upstream branch"),
            row["adoptedCommit"] as? String ?: error("Invalid adopted commit"),
        )
    }

    fun check(
        baseline: TvUpstreamBaseline,
        readComparison: (String) -> Pair<String, String> = { url ->
            PublicNetwork.getText(
                url,
                headers = mapOf("Accept" to "application/vnd.github+json",
                    "X-GitHub-Api-Version" to "2022-11-28", "User-Agent" to "MuFlow"),
                connectTimeoutMs = 8000, readTimeoutMs = 8500, limitBytes = RESPONSE_LIMIT,
            )
        },
    ): TvUpstreamComparison {
        val (text, finalUrl) = readComparison(baseline.apiUrl)
        val uri = URI(finalUrl)
        require(PublicNetwork.originOf(uri) == "https://api.github.com" && uri.rawUserInfo == null)
        require(text.toByteArray(Charsets.UTF_8).size <= RESPONSE_LIMIT)
        val row = Json.parseObject(text)
        val ahead = commitCount(row["ahead_by"])
        val behind = commitCount(row["behind_by"])
        val status = when {
            row["status"] == "identical" && ahead == 0L && behind == 0L -> TvUpstreamStatus.CURRENT
            row["status"] == "ahead" && ahead > 0L && behind == 0L -> TvUpstreamStatus.AVAILABLE
            row["status"] == "behind" && ahead == 0L && behind > 0L -> TvUpstreamStatus.HISTORY_CHANGED
            row["status"] == "diverged" && ahead > 0L && behind > 0L -> TvUpstreamStatus.HISTORY_CHANGED
            else -> error("Invalid upstream comparison")
        }
        return TvUpstreamComparison(status, baseline, ahead, behind)
    }

    private fun commitCount(value: Any?): Long {
        val number = (value as? Number)?.toDouble() ?: error("Invalid commit count")
        require(number.isFinite() && number >= 0 && number <= 9_007_199_254_740_991.0 && number % 1.0 == 0.0)
        return number.toLong()
    }
}
