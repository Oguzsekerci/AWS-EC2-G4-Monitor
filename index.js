const https = require('https');
const AWS = require('aws-sdk');

exports.handler = async (event, context) => {
    const webhookPath = process.env.SLACK_WEBHOOK_URL;
    const message = await getSlackDescribeResponse();
    await sendToSlack(webhookPath, message);
};

async function sendToSlack(path, message) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify(message);
        const options = {
            hostname: 'hooks.slack.com',
            method: 'POST',
            path: path,
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body)
            }
        };

        const req = https.request(options, (res) => {
            res.on('data', () => {});
            res.on('end', resolve);
        });

        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

async function describeRegions() {
    const ec2Client = new AWS.EC2();
    return new Promise((resolve, reject) => {
        ec2Client.describeRegions({}, (err, data) => {
            if (err) return reject(err);
            resolve(data);
        });
    });
}

async function describeEC2Instances(regionName) {
    const params = {
        Filters: [
            { Name: 'instance-state-code', Values: ['0', '16'] },
            {
                Name: 'instance-type',
                Values: [
                    'g4ad.xlarge', 'g3s.xlarge', 'g3.16xlarge', 'g3.8xlarge', 'g3.4xlarge',
                    'g4ad.2xlarge', 'g4ad.4xlarge', 'g4ad.8xlarge', 'g4ad.16xlarge',
                    'g4dn.xlarge', 'g4dn.2xlarge', 'g4dn.4xlarge', 'g4dn.8xlarge',
                    'g4dn.12xlarge', 'g4dn.16xlarge', 'g4dn.metal'
                ]
            }
        ]
    };
    const ec2Client = new AWS.EC2({ region: regionName });
    return new Promise((resolve, reject) => {
        ec2Client.describeInstances(params, (err, data) => {
            if (err) return reject(err);
            resolve({ data, regionName });
        });
    });
}

function describeResponseToInstance(response) {
    return response.data.Reservations.flatMap(reservation =>
        reservation.Instances.map(instance => {
            const nameTag = (instance.Tags || []).find(tag => tag.Key === 'Name');
            return {
                id: instance.InstanceId,
                name: nameTag ? nameTag.Value : 'Empty',
                publicIp: instance.PublicIpAddress || 'N/A',
                type: instance.InstanceType,
                regionName: response.regionName
            };
        })
    );
}

function instanceToBlock(instance) {
    return [
        {
            type: 'section',
            fields: [
                { type: 'mrkdwn', text: ':computer: *Region:* ' + instance.regionName },
                { type: 'mrkdwn', text: '*Name:* ' + instance.name },
                { type: 'mrkdwn', text: '*ID:* ' + instance.id },
                { type: 'mrkdwn', text: '*IP:* ' + instance.publicIp },
                { type: 'mrkdwn', text: '*Type:* ' + instance.type }
            ]
        }
    ];
}

async function getSlackDescribeResponse() {
    const regionResponse = await describeRegions();
    const regionNames = regionResponse.Regions.map(r => r.RegionName);
    const ec2Responses = await Promise.all(regionNames.map(region => describeEC2Instances(region)));

    const blocks = ec2Responses.flatMap(response => {
        const instances = describeResponseToInstance(response);
        return instances.flatMap(instance => instanceToBlock(instance));
    });

    const header = {
        type: 'section',
        text: {
            type: 'mrkdwn',
            text: 'Hello Team :wave:\nThese machines are pricey — turn them off if not in use. :oguzdab:'
        }
    };

    return { blocks: [header, ...blocks] };
}
